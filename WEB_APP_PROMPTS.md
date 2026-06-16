# Web Uygulamalarını İnşa Ettirmek İçin Promptlar

Bu dosya, projedeki iki web uygulamasını bir AI coding agent'a yaptırmak için kullanılabilecek ürün/uygulama geliştirme promptlarını içerir.

Not: Bunlar uygulama içinde çalışan model promptları değil; uygulamaların inşa edilmesi için verilecek geliştirme promptlarıdır. API anahtarları bu dosyaya eklenmemiştir.

## 1. Ana Uygulama: Turkcell HyperPersonalization

### 1.1. İlk Next.js Arayüz Promptu

```text
Bu projedeki müşteri churn, şikayet, sentiment, IVR ve next-best-action çıktıları için Next.js ile modern bir web arayüzü oluştur.

Amaç:
- Python/Kaggle notebook çıktılarından üretilen CSV tablolarını okunabilir bir dashboard'a dönüştür.
- Telco çağrı merkezi, CRM ve müşteri deneyimi ekiplerinin kullanabileceği profesyonel bir arayüz yap.
- Ana ekran landing page değil, doğrudan kullanılabilir dashboard olsun.

Beklenen özellikler:
- Genel metrik kartları: toplam müşteri, ortalama churn riski, ortalama port-out riski, çözümlenmemiş şikayet oranı, pazarlama izni olmayan müşteri sayısı.
- Dağılım bölümleri: şikayet kategorisi, sentiment, urgency, önerilen aksiyon, aksiyon önceliği.
- Müşteri tablo/listesi: customer_id, complaint_category, churn_risk_score, port_out_risk_score, sentiment_label, next_best_action, recommended_channel.
- Eğitim case kartları ve generated communication examples bölümü.
- Prompt template'leri görüntüleyebileceğim bir alan.

Teknik beklenti:
- Next.js App Router kullan.
- CSV dosyalarını server-side route/helper ile oku.
- Tasarım sade, kurumsal, scan edilebilir ve çağrı merkezi operasyonuna uygun olsun.
- Büyük marketing hero yerine operasyonel dashboard hissi ver.
- Responsive çalışsın.
```

### 1.2. ChatGPT API Entegrasyonu Promptu

```text
Next.js arayüzüne ChatGPT API entegrasyonu ekle.

Amaç:
- Seçilen müşteri için müşteri sinyallerini OpenAI API'ye gönder.
- Agent assist çıktısı üret: önerilen aksiyon, gerekçe, müşteriye söylenecek mesaj ve guardrail.
- API key sadece server-side .env.local üzerinden okunsun; client'a sızmasın.

Beklenen özellikler:
- /api/ai route'u oluştur.
- Müşteri ID alıp ilgili CSV kaydını bul.
- OpenAI Responses API kullan.
- Türkçe, kısa, manipülatif olmayan çağrı merkezi yanıtı üret.
- OPENAI_API_KEY yoksa kural tabanlı fallback dön.
- Model boş çıktı döndürürse kullanıcıya anlaşılır fallback göster.

Güvenlik/guardrail:
- Şikayet çözülmeden satış baskısı önerme.
- İzin yoksa pazarlama mesajı üretme.
- Sahte aciliyet, korku dili, hassas kişisel çıkarım ve gizli ticari niyet kullanma.
- Kimlik doğrulama gerekiyorsa hassas veri istemeyi önermeden genel güvenli doğrulama adımı söyle.
```

### 1.3. End-to-End Çağrı Merkezi Akışı Promptu

```text
Müşterinin çağrı merkezini aramasıyla başlayan ve yapay zekanın önerisine varan uçtan uca bir akış oluştur.

Amaç:
- Arama transkripti, IVR niyeti, müşteri 360 sinyalleri, risk skorları, guardrail ve next-best-action kararını tek ekranda göster.
- Kullanıcı müşteri seçebilsin, çağrı metnini değiştirebilsin ve OpenAI önerisini çalıştırabilsin.

Beklenen akış:
1. Müşteri çağrı merkezini arar.
2. IVR niyeti yakalanır.
3. Müşteri 360 verisi ve şikayet geçmişi getirilir.
4. Churn, port-out, sentiment, urgency, consent ve kampanya yorgunluğu değerlendirilir.
5. Guardrail kontrolü yapılır.
6. Next Best Action seçilir.
7. Agent'a kısa konuşma önerisi ve yapılmaması gerekenler gösterilir.
8. OpenAI aktifse bu kural tabanlı akışı Türkçe bir agent önerisine dönüştürür.

Teknik beklenti:
- /flow sayfası oluştur.
- /api/flow route'u oluştur.
- OpenAI checkbox ile açılıp kapanabilsin.
- API key yoksa veya checkbox kapalıysa rule-based journey gösterilsin.
- UI'da journey, müşteri sinyalleri, final aksiyon ve AI recommendation ayrı bölümler olarak gösterilsin.
```

### 1.4. Agentic Orchestrator Promptu

```text
İlk uygulamayı agentic yap.

Amaç:
- Tek prompt/tek cevap yapısından çıkıp denetlenebilir ajan adımlarına ayrılmış bir orkestrasyon oluştur.
- Müşteri çağrı merkezi senaryosunda context retrieval, intent, risk, guardrail, next-best-action ve communication agent adımları ayrı ayrı çalışsın.

Beklenen agent adımları:
1. Context Retrieval Agent
   - Müşteri 360, şikayet, kanal, IVR ve kampanya sinyallerini toplar.
2. Intent & Complaint Agent
   - Çağrı amacı, IVR intent'i, şikayet kategorisi ve duygu durumunu eşleştirir.
3. Risk Interpretation Agent
   - Churn, port-out, kampanya yorgunluğu ve çözüm durumunu aksiyon önceliğine çevirir.
4. Trust & Consent Guardrail Agent
   - Pazarlama izni, negatif duygu, çözümlenmemiş sorun ve satış risklerini kontrol eder.
5. Next Best Action Agent
   - En uygun aksiyon, öncelik ve kanal önerisini üretir.
6. Communication Agent
   - Agent opening, customer-facing message ve what-not-to-do çıktısını hazırlar.

Beklenen ekran:
- /agent sayfası oluştur.
- Müşteri seçimi, çağrı metni, agent hedefi ve OpenAI sentezi checkbox'ı olsun.
- Her ajan adımı kart olarak görünsün; summary ve evidence alanları açıkça gösterilsin.
- Final Recommendation ve OpenAI Synthesis ayrı panellerde gösterilsin.
- Ana dashboard'dan Agentic Orchestrator ekranına link ver.

Teknik beklenti:
- web/lib/agent.ts içinde orchestration helper'ı oluştur.
- /api/agent route'u oluştur.
- OpenAI yoksa rules mode dön.
- OpenAI varsa ajan adımlarını ve finalRecommendation payload'ını modele vererek kısa Türkçe sentez üret.
- Gizli düşünce zinciri gösterme; sadece denetlenebilir operasyon özetini göster.
```

### 1.5. Veri Sözlüğü Ekleme Promptu

```text
Projeye veri sözlüğü ekle.

Amaç:
- Notebook ve web arayüzünde kullanılan veri alanlarının anlamını açıklayan okunabilir bir veri sözlüğü oluştur.
- Müşteri sinyalleri, şikayet verileri, risk skorları, propensity alanları, consent bilgisi, önerilen aksiyon ve guardrail alanları açıklansın.

Beklenen çıktı:
- Alan adı
- Tip
- Açıklama
- Örnek değer
- Hangi ekranda/tabloda kullanıldığı

Özellikle açıklanacak gruplar:
- Customer profile alanları
- Complaint and sentiment alanları
- IVR and channel alanları
- Risk score alanları
- Product propensity alanları
- Consent and trust guardrail alanları
- Next Best Action alanları
- Communication example alanları
```

## 2. Demo Uygulama: Omnichannel Complaint-to-Action Demo

### 2.1. Yeni Dizinde Demo Proje Oluşturma Promptu

```text
Yeni bir dizinde, omnichannel complaint-to-action demo projesi hazırla.

Amaç:
- Çağrı merkezi, uygulama, bayi ve IVR sinyallerinden yola çıkan küçük ama uçtan uca çalışan bir telco müşteri deneyimi demosu oluştur.
- Demo, müşteri şikayetinden next-best-action ve agent assist çıktısına kadar olan hikayeyi göstermeli.

Beklenen proje:
- Yeni dizin: omnichannel-complaint-to-action-demo
- Sentetik müşteri datası üret.
- Kural tabanlı next-best-action motoru yaz.
- Agent assist metni üret.
- Gemini / AI Studio'ya kopyalanabilir prompt üret.
- Streamlit veya notebook üzerinden çalışabilecek temel demo hazırla.

Beklenen data alanları:
- customer_id
- internet_service
- tech_support
- payment_method
- churn_risk_score
- port_out_risk_score
- customer_value_score
- last_app_event
- last_dealer_event
- ivr_predicted_intent
- ivr_confidence_score
- sentiment
- emotion
- complaint_category
- campaign_fatigue_score
- propensity_tvplus
- propensity_lifebox
- propensity_paycell
- consent_status
- unresolved_issue

Kural motoru örnekleri:
- Consent yoksa Service-Only Communication.
- Çözümlenmemiş sorun + negatif duygu + yüksek churn varsa Human Agent Escalation + Service Recovery.
- Billing şikayeti + yüksek churn varsa Bill Explanation + Package Simplification.
- Kampanya yorgunluğu yüksek ve duygu negatifse No Sales / Wait.
- Risk düşük, duygu nötr/pozitif ve propensity yüksekse Soft Cross-Sell.
- Diğer durumlarda Problem Diagnosis + Guided Resolution.

Çıktılar:
- Agent opening
- Hidden agent action
- What not to do
- Optional next offer
- Trust guardrail
- Copy-ready Gemini prompt
```

### 2.2. Demo Projeye Next.js Arayüz Promptu

```text
Omnichannel complaint-to-action demo projesine Next.js üzerinden bir arayüz yap.

Amaç:
- Streamlit/notebook demosundaki akışı daha şık, sunum yapılabilir ve etkileşimli bir web uygulamasına dönüştür.
- Kullanıcı müşteri seçebilsin, kritik sinyalleri override edebilsin ve rule-based NBA sonucunu anında görebilsin.

Beklenen ekran:
- Agent workspace hissi veren bir arayüz.
- Sol tarafta müşteri seçimi ve sinyal override kontrolleri.
- Orta bölümde müşteri bağlamı, kanal olayları ve risk sinyalleri.
- Sağ/alt bölümde next-best-action, agent opening, hidden action, warning note, next step ve trust guardrail.
- Copy-ready Gemini prompt için textarea ve copy butonu.

Teknik beklenti:
- Next.js App Router kullan.
- CSV datasını server-side helper ile oku.
- /api/demo ile müşteri listesini dön.
- /api/recommend ile seçilen müşteri ve override değerlerine göre NBA, agentOutput ve prompt üret.
- Tasarım landing page değil, gerçek kullanılabilir demo ekranı olsun.
- Responsive çalışsın.
- Görsel olarak çağrı merkezi/CRM operasyon aracı gibi hissettirsin.
```

### 2.3. Demo Prompt Builder Promptu

```text
Demo proje için Gemini / AI Studio'ya kopyalanabilir prompt builder oluştur.

Amaç:
- Kural motorunun ürettiği NBA çıktısını ve müşteri sinyallerini tek bir copy-ready prompt içinde birleştir.
- Prompt iki bölümden oluşsun: SYSTEM PROMPT ve USER PROMPT.

System prompt beklentisi:
- Telco CX asistanı rolü ver.
- Çağrı merkezi temsilcisinin ekranına kısa, güven veren ve aksiyon odaklı öneriler üretmesini söyle.
- Önce çözüm, sonra teklif prensibini vurgula.
- Negatif duygu varsa empati kurmasını söyle.
- Ticari niyeti gizlememesini, korku dili kullanmamasını, hassas kişisel çıkarım yapmamasını belirt.

User prompt beklentisi:
- Müşteri sinyallerini alan alan listele.
- Kural motoru aksiyonunu, hidden agent action'ı ve trust guardrail'i dahil et.
- Beklenen çıktı formatı:
  1. Agent ekranı için 3 cümlelik karşılama metni
  2. Agent için gizli aksiyon önerisi
  3. Bu müşteriye şu anda yapılmaması gereken şey
  4. Uygunsa sonraki adımda önerilebilecek kampanya
  5. Güven guardrail notu
```

## 3. Tek Seferde İki Uygulamayı İstetmek İçin Birleşik Prompt

```text
Bu workspace içinde iki ayrı telco customer experience web uygulaması geliştir.

Birinci uygulama mevcut Turkcell HyperPersonalization projesi altında çalışsın:
- Notebook/CSV çıktılarından operasyonel Next.js dashboard üret.
- Müşteri şikayeti, churn, port-out, sentiment, IVR, consent ve next-best-action verilerini göster.
- ChatGPT API entegrasyonu ekle.
- Müşterinin çağrı merkezini aramasından AI önerisine giden end-to-end flow ekranı yap.
- Son olarak agentic orchestrator ekranı ekle: Context Retrieval, Intent, Risk, Guardrail, NBA ve Communication Agent adımlarını görünür şekilde çalıştır.

İkinci uygulama yeni bir dizinde demo olarak çalışsın:
- Sentetik omnichannel müşteri datası üret.
- Rule-based NBA motoru yaz.
- Agent assist çıktısı ve copy-ready Gemini prompt üret.
- Bunun için Next.js arayüz yap: müşteri seçimi, override kontrolleri, NBA sonucu, agent output ve prompt copy alanı olsun.

Genel kalite beklentileri:
- API anahtarlarını client'a sızdırma.
- `.env.local` içeriğini dokümana veya loglara yazma.
- Şikayet çözülmeden satış baskısı yapma.
- Consent yoksa pazarlama önerme.
- Korku dili, sahte aciliyet ve hassas kişisel çıkarım kullanma.
- UI landing page gibi değil, gerçek operasyon aracı gibi olsun.
- Build/test çalıştır ve yerel URL'leri raporla.
```
