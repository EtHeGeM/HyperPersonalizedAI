"""Explainable Next Best Action engine for Telco complaint scenarios."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any

import pandas as pd


SERVICE_ACTIONS = {
    "Human Agent Escalation",
    "Technical Support",
    "Bill Explanation",
    "Package Simplification",
    "Service Communication Only",
    "No Sales / Wait",
    "Digital Self-Service Guidance",
}
MARKETING_ACTIONS = {"Cross-Sell", "Loyalty Recognition", "Retention Support"}
TECHNICAL_CATEGORIES = {"Network issue", "Internet speed problem", "TV / broadband service issue"}
BILLING_CATEGORIES = {"Billing complaint", "Payment / invoice issue", "Roaming charge issue", "Device installment issue"}


@dataclass
class DecisionContext:
    """Normalized signals used by the NBA decision engine."""

    consent: bool
    unresolved: bool
    negative: bool
    high_urgency: bool
    high_churn: bool
    high_port: bool
    high_value: bool
    high_fatigue: bool
    category: str
    ivr_intent: str
    channel: str
    churn_risk: float
    port_out_risk: float
    complaint_risk: float
    fatigue: float
    value: float
    offer_acceptance: float
    max_propensity: float
    tenure_months: int
    unresolved_interactions: int
    product_count: int

    @property
    def is_technical_issue(self) -> bool:
        return self.category in TECHNICAL_CATEGORIES

    @property
    def is_billing_issue(self) -> bool:
        return self.category in BILLING_CATEGORIES

    @property
    def has_cancel_intent(self) -> bool:
        return self.ivr_intent == "cancel_intent" or self.category == "Cancellation request"

    @property
    def trust_damage(self) -> float:
        return clamp(
            self.complaint_risk * 0.42
            + self.churn_risk * 0.20
            + self.port_out_risk * 0.16
            + self.fatigue * 0.12
            + (0.10 if self.unresolved else 0)
            + (0.08 if self.negative else 0)
            + (0.06 if self.high_urgency else 0)
        )


@dataclass
class ActionCandidate:
    """One scored action option before and after guardrail checks."""

    name: str
    priority: str
    channel: str
    offer_type: str
    reason: str
    guardrail: str
    success_metric: str
    business_value: float
    customer_need: float
    resolution_urgency: float
    channel_suitability: float
    timing_suitability: float
    trust_risk_penalty: float
    fatigue_penalty: float
    consent_penalty: float
    unresolved_penalty: float
    manipulation_risk_penalty: float
    hard_guardrail_reasons: list[str] = field(default_factory=list)
    evidence: list[str] = field(default_factory=list)

    @property
    def score(self) -> float:
        positive = (
            self.business_value
            + self.customer_need
            + self.resolution_urgency
            + self.channel_suitability
            + self.timing_suitability
        )
        negative = (
            self.trust_risk_penalty
            + self.fatigue_penalty
            + self.consent_penalty
            + self.unresolved_penalty
            + self.manipulation_risk_penalty
        )
        return round(clamp((positive - negative) / 5), 4)

    @property
    def eligible(self) -> bool:
        return not self.hard_guardrail_reasons

    def score_breakdown(self) -> dict[str, float]:
        return {
            "business_value": round(self.business_value, 4),
            "customer_need": round(self.customer_need, 4),
            "resolution_urgency": round(self.resolution_urgency, 4),
            "channel_suitability": round(self.channel_suitability, 4),
            "timing_suitability": round(self.timing_suitability, 4),
            "trust_risk_penalty": round(self.trust_risk_penalty, 4),
            "fatigue_penalty": round(self.fatigue_penalty, 4),
            "consent_penalty": round(self.consent_penalty, 4),
            "unresolved_penalty": round(self.unresolved_penalty, 4),
            "manipulation_risk_penalty": round(self.manipulation_risk_penalty, 4),
        }


def clamp(value: float, minimum: float = 0.0, maximum: float = 1.0) -> float:
    """Constrain a numeric score into a bounded interval."""
    return float(max(minimum, min(maximum, value)))


def _float(row: pd.Series, key: str, default: float = 0.0) -> float:
    value = row.get(key, default)
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _int(row: pd.Series, key: str, default: int = 0) -> int:
    value = row.get(key, default)
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _context(row: pd.Series) -> DecisionContext:
    propensity_columns = [column for column in row.index if str(column).startswith("propensity_")]
    max_propensity = max([_float(row, column) for column in propensity_columns] or [0.0])
    churn = _float(row, "churn_risk_score")
    port = _float(row, "port_out_risk_score")
    complaint = _float(row, "complaint_risk_score")
    fatigue = _float(row, "campaign_fatigue_score")
    value = _float(row, "customer_value_score")
    return DecisionContext(
        consent=bool(row.get("consent_status", False)),
        unresolved=row.get("resolution_status") == "unresolved",
        negative=row.get("sentiment_label") == "negative",
        high_urgency=row.get("urgency_level") in ["high", "critical"],
        high_churn=churn >= 0.60,
        high_port=port >= 0.60,
        high_value=value >= 0.65,
        high_fatigue=fatigue >= 0.60,
        category=str(row.get("complaint_category", "")),
        ivr_intent=str(row.get("ivr_predicted_intent", "")),
        channel=str(row.get("last_channel", "")),
        churn_risk=churn,
        port_out_risk=port,
        complaint_risk=complaint,
        fatigue=fatigue,
        value=value,
        offer_acceptance=_float(row, "offer_acceptance_probability"),
        max_propensity=max_propensity,
        tenure_months=_int(row, "tenure_months"),
        unresolved_interactions=_int(row, "unresolved_interactions_30d"),
        product_count=_int(row, "product_count"),
    )


def _priority(score: float, ctx: DecisionContext) -> str:
    if ctx.high_urgency and ctx.unresolved and score >= 0.55:
        return "Critical"
    if score >= 0.70 or ctx.high_churn or ctx.high_port:
        return "High"
    if score >= 0.38:
        return "Medium"
    return "Low"


def _base_candidate(
    name: str,
    ctx: DecisionContext,
    *,
    channel: str,
    offer_type: str,
    reason: str,
    guardrail: str,
    success_metric: str,
    business_value: float,
    customer_need: float,
    resolution_urgency: float,
    channel_suitability: float,
    timing_suitability: float,
    trust_risk_penalty: float,
    fatigue_penalty: float,
    consent_penalty: float,
    unresolved_penalty: float,
    manipulation_risk_penalty: float,
    evidence: list[str],
) -> ActionCandidate:
    preliminary_score = clamp(
        (
            business_value
            + customer_need
            + resolution_urgency
            + channel_suitability
            + timing_suitability
            - trust_risk_penalty
            - fatigue_penalty
            - consent_penalty
            - unresolved_penalty
            - manipulation_risk_penalty
        )
        / 5
    )
    return ActionCandidate(
        name=name,
        priority=_priority(preliminary_score, ctx),
        channel=channel,
        offer_type=offer_type,
        reason=reason,
        guardrail=guardrail,
        success_metric=success_metric,
        business_value=clamp(business_value),
        customer_need=clamp(customer_need),
        resolution_urgency=clamp(resolution_urgency),
        channel_suitability=clamp(channel_suitability),
        timing_suitability=clamp(timing_suitability),
        trust_risk_penalty=clamp(trust_risk_penalty),
        fatigue_penalty=clamp(fatigue_penalty),
        consent_penalty=clamp(consent_penalty),
        unresolved_penalty=clamp(unresolved_penalty),
        manipulation_risk_penalty=clamp(manipulation_risk_penalty),
        evidence=evidence,
    )


def _candidate_specs(ctx: DecisionContext) -> list[ActionCandidate]:
    service_need = clamp(ctx.complaint_risk * 0.55 + ctx.churn_risk * 0.20 + ctx.port_out_risk * 0.15 + (0.10 if ctx.unresolved else 0))
    urgency = clamp(ctx.complaint_risk * 0.46 + ctx.port_out_risk * 0.20 + (0.20 if ctx.high_urgency else 0) + (0.12 if ctx.unresolved else 0))
    trust = ctx.trust_damage
    channel_service = 0.92 if ctx.channel in {"Call Center", "IVR"} else 0.78
    digital_channel = 0.88 if ctx.channel in {"Mobile App", "Web"} else 0.72

    return [
        _base_candidate(
            "Human Agent Escalation",
            ctx,
            channel="Senior call center agent" if not ctx.has_cancel_intent else "Retention save desk",
            offer_type="Root-cause based service recovery",
            reason="High-risk complaint signals require a human diagnosis before any commercial action.",
            guardrail="Resolve the complaint before mentioning any commercial offer.",
            success_metric="First call resolution and NPS recovery",
            business_value=clamp(ctx.value * 0.35 + ctx.churn_risk * 0.30 + ctx.port_out_risk * 0.25),
            customer_need=clamp(service_need + (0.18 if ctx.has_cancel_intent else 0)),
            resolution_urgency=clamp(urgency + (0.20 if ctx.has_cancel_intent else 0)),
            channel_suitability=channel_service,
            timing_suitability=0.90 if ctx.unresolved or ctx.has_cancel_intent else 0.55,
            trust_risk_penalty=trust * 0.10,
            fatigue_penalty=0.02,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.04,
            evidence=["human review", "risk diagnosis", "complaint-first handling"],
        ),
        _base_candidate(
            "Technical Support",
            ctx,
            channel="Technical support team",
            offer_type="Service quality check",
            reason="The complaint is service-performance related; fixing quality is the priority.",
            guardrail="Do not compensate before diagnosing the technical issue.",
            success_metric="Technical resolution and repeat complaint reduction",
            business_value=clamp(ctx.churn_risk * 0.25 + ctx.value * 0.25 + (0.20 if ctx.is_technical_issue else 0)),
            customer_need=clamp(service_need + (0.35 if ctx.is_technical_issue else 0)),
            resolution_urgency=clamp(urgency + (0.24 if ctx.is_technical_issue else 0)),
            channel_suitability=0.90,
            timing_suitability=0.90 if ctx.is_technical_issue else 0.50,
            trust_risk_penalty=trust * 0.08,
            fatigue_penalty=0.02,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.03,
            evidence=["technical category", "repeat complaint prevention"],
        ),
        _base_candidate(
            "Bill Explanation",
            ctx,
            channel="Call center + app bill detail",
            offer_type="Package simplification; retention discount only if root issue remains",
            reason="Billing or payment confusion should be clarified before discounts or sales.",
            guardrail="Show bill components clearly; avoid hiding commercial intent.",
            success_metric="Bill dispute resolution and retained ARPU",
            business_value=clamp(ctx.value * 0.30 + ctx.churn_risk * 0.20 + (0.18 if ctx.is_billing_issue else 0)),
            customer_need=clamp(service_need + (0.30 if ctx.is_billing_issue else 0)),
            resolution_urgency=clamp(urgency + (0.16 if ctx.is_billing_issue else 0)),
            channel_suitability=0.86,
            timing_suitability=0.88 if ctx.is_billing_issue else 0.48,
            trust_risk_penalty=trust * 0.10,
            fatigue_penalty=0.02,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.05,
            evidence=["bill clarity", "price transparency"],
        ),
        _base_candidate(
            "Package Simplification",
            ctx,
            channel="App + agent summary",
            offer_type="Simpler package recommendation",
            reason="Customer confusion about package rights calls for a clear comparison and simpler path.",
            guardrail="Use plain language and clear price/benefit comparison.",
            success_metric="Package understanding and reduced repeat calls",
            business_value=clamp(ctx.value * 0.18 + ctx.churn_risk * 0.16 + (0.15 if ctx.category == "Package confusion" else 0)),
            customer_need=clamp(service_need + (0.28 if ctx.category == "Package confusion" else 0)),
            resolution_urgency=clamp(urgency + (0.10 if ctx.category == "Package confusion" else 0)),
            channel_suitability=0.82,
            timing_suitability=0.85 if ctx.category == "Package confusion" else 0.55,
            trust_risk_penalty=trust * 0.10,
            fatigue_penalty=ctx.fatigue * 0.05,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.08,
            evidence=["package clarity", "plain-language recommendation"],
        ),
        _base_candidate(
            "Service Communication Only",
            ctx,
            channel="Inbound service channel",
            offer_type="No marketing offer",
            reason="Marketing consent, complaint state, or trust risk makes service-only communication safer.",
            guardrail="Do not generate marketing communication without consent.",
            success_metric="Complaint resolution rate",
            business_value=clamp(ctx.churn_risk * 0.12 + ctx.value * 0.10),
            customer_need=clamp(service_need + (0.25 if not ctx.consent else 0)),
            resolution_urgency=clamp(urgency + (0.08 if not ctx.consent else 0)),
            channel_suitability=0.86,
            timing_suitability=0.92 if not ctx.consent or ctx.unresolved else 0.58,
            trust_risk_penalty=trust * 0.04,
            fatigue_penalty=0.00,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.02,
            evidence=["service-only safety", "consent-aware communication"],
        ),
        _base_candidate(
            "No Sales / Wait",
            ctx,
            channel="Service channel only",
            offer_type="No offer",
            reason="Campaign fatigue or negative sentiment makes additional sales contact risky.",
            guardrail="Suppress sales contact until trust recovers.",
            success_metric="Campaign fatigue reduction and opt-out prevention",
            business_value=clamp(ctx.churn_risk * 0.10 + ctx.port_out_risk * 0.08),
            customer_need=clamp(service_need + (0.22 if ctx.high_fatigue else 0)),
            resolution_urgency=clamp(urgency * 0.65),
            channel_suitability=0.82,
            timing_suitability=0.92 if ctx.high_fatigue or ctx.negative else 0.45,
            trust_risk_penalty=trust * 0.03,
            fatigue_penalty=0.00,
            consent_penalty=0.00,
            unresolved_penalty=0.00,
            manipulation_risk_penalty=0.02,
            evidence=["fatigue suppression", "relationship cooling period"],
        ),
        _base_candidate(
            "Retention Support",
            ctx,
            channel="Retention save desk",
            offer_type="Transparent retention support",
            reason="Port-out or cancellation signals require transparent retention diagnosis.",
            guardrail="Do not use pressure; explain options transparently.",
            success_metric="Port-out prevention and complaint closure",
            business_value=clamp(ctx.value * 0.30 + ctx.port_out_risk * 0.35 + ctx.churn_risk * 0.20),
            customer_need=clamp(service_need + (0.26 if ctx.has_cancel_intent else 0)),
            resolution_urgency=clamp(urgency + (0.24 if ctx.high_port or ctx.has_cancel_intent else 0)),
            channel_suitability=0.88,
            timing_suitability=0.86 if ctx.high_port or ctx.has_cancel_intent else 0.42,
            trust_risk_penalty=trust * 0.22,
            fatigue_penalty=ctx.fatigue * 0.12,
            consent_penalty=0.00 if ctx.consent else 0.30,
            unresolved_penalty=0.14 if ctx.unresolved and ctx.negative else 0.00,
            manipulation_risk_penalty=0.18,
            evidence=["retention review", "transparent choice architecture"],
        ),
        _base_candidate(
            "Cross-Sell",
            ctx,
            channel="App or outbound if opted in",
            offer_type="Educational optional offer",
            reason="High propensity and low active complaint risk can allow a soft educational cross-sell.",
            guardrail="Make the offer optional and transparent.",
            success_metric="Offer acceptance without complaint increase",
            business_value=clamp(ctx.value * 0.25 + ctx.offer_acceptance * 0.25 + ctx.max_propensity * 0.35),
            customer_need=clamp(ctx.max_propensity * 0.38 + (0.12 if ctx.product_count <= 3 else 0)),
            resolution_urgency=0.12,
            channel_suitability=digital_channel,
            timing_suitability=clamp(0.82 - ctx.complaint_risk * 0.45 - ctx.fatigue * 0.25),
            trust_risk_penalty=trust * 0.35,
            fatigue_penalty=ctx.fatigue * 0.35,
            consent_penalty=0.00 if ctx.consent else 1.00,
            unresolved_penalty=0.72 if ctx.unresolved else 0.00,
            manipulation_risk_penalty=0.22 if ctx.negative else 0.10,
            evidence=["propensity", "optional offer", "marketing eligibility"],
        ),
        _base_candidate(
            "Loyalty Recognition",
            ctx,
            channel="App inbox or email",
            offer_type="Recognition benefit",
            reason="Long-tenure low-risk customers can be recognized without aggressive selling.",
            guardrail="Avoid unnecessary discount pressure.",
            success_metric="Engagement and NPS",
            business_value=clamp(ctx.value * 0.24 + (0.20 if ctx.tenure_months >= 36 else 0)),
            customer_need=clamp((0.22 if ctx.tenure_months >= 36 else 0) + (0.10 if ctx.churn_risk < 0.35 else 0)),
            resolution_urgency=0.08,
            channel_suitability=digital_channel,
            timing_suitability=clamp(0.80 - ctx.complaint_risk * 0.25 - ctx.fatigue * 0.15),
            trust_risk_penalty=trust * 0.16,
            fatigue_penalty=ctx.fatigue * 0.12,
            consent_penalty=0.00 if ctx.consent else 0.60,
            unresolved_penalty=0.28 if ctx.unresolved else 0.00,
            manipulation_risk_penalty=0.08,
            evidence=["tenure", "relationship recognition"],
        ),
        _base_candidate(
            "Digital Self-Service Guidance",
            ctx,
            channel="App inbox + IVR follow-up",
            offer_type="Service guidance",
            reason="A trust-safe default can guide customers to resolution when no sharper action dominates.",
            guardrail="Keep communication useful and non-manipulative.",
            success_metric="Self-service completion and repeat contact reduction",
            business_value=clamp(ctx.value * 0.08 + ctx.churn_risk * 0.08),
            customer_need=clamp(service_need * 0.70),
            resolution_urgency=clamp(urgency * 0.55),
            channel_suitability=digital_channel,
            timing_suitability=0.72 if not ctx.high_urgency else 0.45,
            trust_risk_penalty=trust * 0.08,
            fatigue_penalty=ctx.fatigue * 0.03,
            consent_penalty=0.00,
            unresolved_penalty=0.05 if ctx.high_urgency and ctx.unresolved else 0.00,
            manipulation_risk_penalty=0.03,
            evidence=["default guidance", "low-pressure resolution"],
        ),
    ]


def _apply_hard_guardrails(candidates: list[ActionCandidate], ctx: DecisionContext) -> list[ActionCandidate]:
    for candidate in candidates:
        reasons: list[str] = []
        cancellation_trigger = ctx.category == "Cancellation request" or (ctx.high_port and ctx.ivr_intent == "cancel_intent")
        human_trigger = (
            cancellation_trigger
            or (ctx.unresolved and (ctx.high_urgency or ctx.negative or ctx.unresolved_interactions >= 2))
            or (ctx.high_churn and ctx.high_value and ctx.unresolved)
        )
        if candidate.name == "Human Agent Escalation" and not human_trigger:
            reasons.append("human escalation requires unresolved, cancellation, or high-value risk trigger")
        if candidate.name in MARKETING_ACTIONS and not ctx.consent:
            reasons.append("marketing consent is missing")
        if candidate.name in MARKETING_ACTIONS and ctx.unresolved and ctx.negative and ctx.high_urgency:
            reasons.append("unresolved high-urgency negative complaint blocks sales")
        if candidate.name == "Cross-Sell" and ctx.unresolved:
            reasons.append("cross-sell blocked until active complaint is resolved")
        if candidate.name == "Cross-Sell" and ctx.high_fatigue:
            reasons.append("campaign fatigue suppresses outbound sales")
        if candidate.name == "Retention Support" and not (ctx.category == "Cancellation request" or (ctx.high_port and ctx.ivr_intent == "cancel_intent")):
            reasons.append("retention support requires port-out or cancellation signal")
        if candidate.name == "Loyalty Recognition" and ctx.tenure_months < 36:
            reasons.append("loyalty recognition requires long tenure")
        candidate.hard_guardrail_reasons = reasons
    return candidates


def build_action_candidates(row: pd.Series) -> pd.DataFrame:
    """Return scored and guardrail-checked NBA candidates for one customer."""
    ctx = _context(row)
    candidates = _apply_hard_guardrails(_candidate_specs(ctx), ctx)
    records: list[dict[str, Any]] = []
    for candidate in sorted(candidates, key=lambda item: (item.eligible, item.score), reverse=True):
        records.append(
            {
                "candidate_action": candidate.name,
                "eligible": candidate.eligible,
                "nba_score": candidate.score,
                "action_priority": candidate.priority,
                "recommended_channel": candidate.channel,
                "recommended_offer_type": candidate.offer_type,
                "reason_for_action": candidate.reason,
                "trust_guardrail": candidate.guardrail,
                "success_metric": candidate.success_metric,
                "score_breakdown": candidate.score_breakdown(),
                "evidence": candidate.evidence,
                "suppression_reasons": candidate.hard_guardrail_reasons,
            }
        )
    return pd.DataFrame(records)


def _select_winner(candidates: list[ActionCandidate]) -> ActionCandidate:
    eligible = [candidate for candidate in candidates if candidate.eligible]
    if not eligible:
        fallback = next(candidate for candidate in candidates if candidate.name == "Service Communication Only")
        fallback.hard_guardrail_reasons = []
        return fallback
    return sorted(eligible, key=lambda candidate: candidate.score, reverse=True)[0]


def _decision_trace(winner: ActionCandidate, candidates: list[ActionCandidate], ctx: DecisionContext) -> list[str]:
    suppressed = [candidate for candidate in candidates if not candidate.eligible]
    trace = [
        f"Selected {winner.name} with score {winner.score:.2f}.",
        f"Trust damage score is {ctx.trust_damage:.2f}; complaint risk={ctx.complaint_risk:.2f}, fatigue={ctx.fatigue:.2f}.",
        f"Primary evidence: {', '.join(winner.evidence)}.",
    ]
    if suppressed:
        names = ", ".join(candidate.name for candidate in suppressed[:4])
        trace.append(f"Suppressed actions: {names}.")
    if not ctx.consent:
        trace.append("Marketing actions were blocked because consent is missing.")
    if ctx.unresolved and ctx.negative:
        trace.append("Unresolved negative complaint shifted the decision toward service recovery.")
    return trace


def recommend_action(row: pd.Series) -> dict[str, object]:
    """Recommend one NBA and include explainable scoring metadata."""
    ctx = _context(row)
    candidates = _apply_hard_guardrails(_candidate_specs(ctx), ctx)
    winner = _select_winner(candidates)
    suppressed = [
        {"action": candidate.name, "reasons": candidate.hard_guardrail_reasons}
        for candidate in candidates
        if candidate.hard_guardrail_reasons
    ]
    top_candidates = [
        {"action": candidate.name, "score": candidate.score, "eligible": candidate.eligible}
        for candidate in sorted(candidates, key=lambda item: (item.eligible, item.score), reverse=True)[:5]
    ]

    return {
        "next_best_action": winner.name,
        "action_priority": winner.priority,
        "recommended_channel": winner.channel,
        "recommended_offer_type": winner.offer_type,
        "reason_for_action": winner.reason,
        "trust_guardrail": winner.guardrail,
        "success_metric": winner.success_metric,
        "nba_score": winner.score,
        "business_value_score": round(winner.business_value, 4),
        "customer_need_score": round(winner.customer_need, 4),
        "resolution_urgency_score": round(winner.resolution_urgency, 4),
        "channel_suitability_score": round(winner.channel_suitability, 4),
        "timing_suitability_score": round(winner.timing_suitability, 4),
        "trust_risk_penalty": round(winner.trust_risk_penalty, 4),
        "campaign_fatigue_penalty": round(winner.fatigue_penalty, 4),
        "consent_violation_penalty": round(winner.consent_penalty, 4),
        "unresolved_complaint_penalty": round(winner.unresolved_penalty, 4),
        "manipulation_risk_penalty": round(winner.manipulation_risk_penalty, 4),
        "trust_damage_score": round(ctx.trust_damage, 4),
        "decision_trace": json.dumps(_decision_trace(winner, candidates, ctx), ensure_ascii=False),
        "top_candidate_scores": json.dumps(top_candidates, ensure_ascii=False),
        "suppressed_actions": json.dumps(suppressed, ensure_ascii=False),
        "score_breakdown": json.dumps(winner.score_breakdown(), ensure_ascii=False),
    }


def apply_next_best_action(df: pd.DataFrame) -> pd.DataFrame:
    """Apply the explainable NBA engine to every customer and append action columns."""
    action_df = pd.DataFrame([recommend_action(row) for _, row in df.iterrows()])
    return pd.concat([df.reset_index(drop=True), action_df], axis=1)


def build_action_explanations(df: pd.DataFrame) -> pd.DataFrame:
    """Create human-readable explanations for each recommended action."""
    rows = []
    for _, row in df.iterrows():
        score = row.get("nba_score", None)
        score_text = f" Skor: {float(score):.2f}." if pd.notna(score) else ""
        short = f"{row['next_best_action']} önerildi çünkü {row['reason_for_action']}{score_text}"
        business = (
            f"Bu müşteri için churn riski {row['churn_risk_score']:.2f}, port-out riski {row['port_out_risk_score']:.2f}, "
            f"şikayet kategorisi '{row['complaint_category']}' ve duygu durumu '{row['sentiment_label']}'. "
            f"Önerilen kanal: {row['recommended_channel']}."
        )
        if "trust_damage_score" in row:
            business += f" Güven hasarı skoru {row['trust_damage_score']:.2f}."
        wrong = "Yanlış aksiyon güven kaybı, opt-out, tekrar arama veya gereksiz indirim maliyeti yaratabilir."
        if row["next_best_action"] in ["Cross-Sell", "Upsell", "Retention Support"]:
            wrong = "Çözülmemiş şikayet varken satış yapılırsa müşteri baskı hissedebilir ve güven zarar görebilir."
        rows.append(
            {
                "customer_id": row["customer_id"],
                "next_best_action": row["next_best_action"],
                "short_explanation": short,
                "business_explanation": business,
                "risk_if_wrong_action_taken": wrong,
            }
        )
    return pd.DataFrame(rows)
