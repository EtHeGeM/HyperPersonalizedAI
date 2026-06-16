# Telco Hyper-Personalized AI Demo

Bu proje, telco müşteri şikayetlerini ve müşteri sinyallerini kullanarak güven temelli **Next Best Action** kararları üreten bir eğitim ve demo uygulamasıdır.

Ana deneyim **web arayüzüdür**. Python/notebook tarafı veriyi ve analiz çıktılarını üretir; Next.js web arayüzü ise bu çıktıları dashboard, çağrı merkezi akışı, ajan orkestrasyonu ve yapay zeka destekli temsilci deneyimi olarak gösterir.

## Demo Ne Anlatıyor?

Telco ekiplerinde çoğu zaman churn riski, port-out riski, ürün eğilimi, IVR niyeti, şikayet geçmişi, kampanya yorgunluğu ve izin bilgisi ayrı sistemlerde durur. Bu demo şu soruya odaklanır:

> Müşteri şikayet ettiğinde satış mı yapılmalı, sorun mu çözülmeli, temsilciye mi eskale edilmeli, fatura mı açıklanmalı, paket mi sadeleştirilmeli, yoksa pazarlama iletişimi tamamen bastırılmalı mı?

Demo, bu kararı verirken şu prensibi öne çıkarır:

**Önce güven ve çözüm, sonra uygun ise teklif.**

## Hızlı Başlangıç: Web Arayüzü

Önce Python çıktılarının mevcut olduğundan emin olun. Projede hazır çıktı dosyaları yoksa aşağıdaki notebook/pipeline adımını çalıştırın.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
jupyter nbconvert --to notebook --execute notebooks/01_complaint_to_action_pipeline.ipynb --inplace
```

Ardından web arayüzünü başlatın:

```bash
cd web
npm install
npm run dev
```

Tarayıcıda açın:

```text
http://localhost:3000
```

## İlk Defa Giren Kullanıcı İçin Önerilen Akış

1. Ana dashboard ile başlayın:

   ```text
   http://localhost:3000
   ```

   Burada KPI kartları, şikayet dağılımları, NBA aksiyonları, risk skorları, segment/aksiyon matrisi ve müşteri tablosu görülür.

2. Bir müşteri seçip AI destekli çıktı üretmeyi deneyin.

   Ana ekrandaki müşteri panelinde seçili müşteri için temsilci yanıtı veya kısa müşteri mesajı üretilebilir. OpenAI API anahtarı yoksa arayüz güvenli fallback metni döndürür.

3. Çağrı merkezi yolculuğunu açın:

   ```text
   http://localhost:3000/flow
   ```

   Bu ekran müşterinin aramasıyla başlayan süreci simüle eder: çağrı metni, IVR niyeti, müşteri 360 sinyalleri, karar yolu, güven bariyeri ve temsilciye önerilen çıktı.

4. Ajanlı orkestrasyon ekranına geçin:

   ```text
   http://localhost:3000/agent
   ```

   Bu ekran web demosunun en gelişmiş bölümüdür. Müşteri profili, analiz sonucu, temas geçmişi, NBA kararı, guardrail kontrolü, aktivasyon tetikleri, kanal promptları ve mock job çıktıları tek yerde görünür.

5. “Müşteri temsilcisi Eren” chat alanında soru sorun.

   Örnek sorular:

   ```text
   Müşteri daha önce bu konu için aramış mı?
   ```

   ```text
   Bu müşteriye kampanya önermeli miyim?
   ```

   ```text
   Temsilci olarak müşteriye nasıl cevap vermeliyim?
   ```

   Chat yanıtları müşteri profili, önceki temaslar, şikayet durumu ve guardrail kararına göre üretilir.

## OpenAI API Kullanımı

Web arayüzü API anahtarı olmadan da çalışır. Bu durumda deterministic/fallback çıktılar gösterilir.

OpenAI destekli yanıtları açmak için:

```bash
cd web
cp .env.example .env.local
```

`web/.env.local` içine şunu ekleyin:

```bash
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5-mini
```

Sonra web sunucusunu yeniden başlatın:

```bash
npm run dev
```

Not: `.env.local` commit edilmemelidir.

## Web Ekranları

### `/`

Ana karar dashboardudur. Şunları gösterir:

- Toplam müşteri, ortalama churn riski, çözülmemiş şikayet oranı ve izinsiz müşteri sayısı
- Şikayet kategorisi, duygu, aksiyon ve öncelik dağılımları
- Korelasyon heatmap
- Risk dağılımı
- Skor histogramları
- Segment x aksiyon matrisi
- Filtrelenebilir müşteri NBA tablosu
- Seçili müşteri için AI destekli temsilci mesajı

### `/flow`

Çağrı merkezi demo akışıdır. Bir müşteri ve çağrı metni seçilir, ardından sistem:

- Çağrı özetini alır
- IVR niyetini ve müşteri 360 sinyallerini gösterir
- NBA karar yolunu açıklar
- Satış/servis/eskalasyon kararını üretir
- OpenAI varsa formatlı temsilci önerisi döndürür

### `/agent`

Ajanlı veri çekme ve aktivasyon orkestrasyonu ekranıdır. Özellikle demo sunumlarında önerilen ana ekrandır.

Bu ekran:

- CSV veya mock müşteri kaydını seçer
- Müşteri profilini, analiz sonucunu ve temas geçmişini bir araya getirir
- NBA önerisini ve temsilci paneli çıktısını üretir
- Pazarlama izni, çözülmemiş şikayet ve kampanya yorgunluğu gibi guardrail kontrollerini gösterir
- SMS/push/reklam/arama tetiklerini mock activation job olarak oluşturur
- Tool-calling izi varsa hangi araçların çağrıldığını gösterir
- Müşteri temsilcisi gibi cevap veren chat alanı sunar

## Veri Akışı

Notebook veya Python pipeline şu çıktıları üretir:

```text
outputs/tables/
outputs/prompts/
outputs/charts/
outputs/reports/
```

Next.js uygulaması özellikle şu dosyalara bağlıdır:

```text
outputs/tables/next_best_action_recommendations.csv
outputs/tables/customer_signal_segments.csv
outputs/tables/complaint_category_summary.csv
outputs/tables/sentiment_emotion_summary.csv
outputs/tables/final_training_case_cards.csv
outputs/tables/generated_communication_examples.csv
outputs/prompts/*.txt
```

Bu dosyalar yoksa önce notebook/pipeline adımını çalıştırın.

## Proje Yapısı

```text
.
├── README.md
├── requirements.txt
├── notebooks/
│   └── 01_complaint_to_action_pipeline.ipynb
├── data/
│   ├── raw/
│   ├── interim/
│   └── processed/
├── src/
│   ├── data_loader.py
│   ├── synthetic_data.py
│   ├── complaint_analysis.py
│   ├── segmentation.py
│   ├── next_best_action.py
│   ├── llm_prompt_templates.py
│   ├── evaluation.py
│   └── visualization.py
├── outputs/
│   ├── charts/
│   ├── tables/
│   ├── prompts/
│   └── reports/
├── app/
│   └── streamlit_app.py
└── web/
    ├── app/
    ├── lib/
    └── package.json
```

## Eğitimde Kullanım

Bu demo şu konuları anlatmak için tasarlanmıştır:

- Yüksek ürün eğilimi her zaman satış yapılacağı anlamına gelmez
- Negatif duygu ve çözülmemiş şikayet satış baskısını bastırmalıdır
- IVR niyeti ve temas geçmişi temsilci ekranını daha güçlü hale getirir
- Kampanya yorgunluğu outbound iletişim kararını değiştirmelidir
- Pazarlama izni yoksa yalnızca servis iletişimi yapılmalıdır
- LLM çıktıları guardrail ve insan onayı ile kullanılmalıdır
- NBA başarısı sadece skorla değil, deney/ölçüm ve güven metrikleriyle değerlendirilmelidir

## Gizlilik ve Etik Kişiselleştirme

- Hassas nitelik çıkarımı yapılmaz.
- Korku dili veya manipülatif aciliyet kullanılmaz.
- Ticari niyet saklanmaz.
- Müşteri rahatsız edecek kadar aşırı kişiselleştirme yapılmaz.
- `consent_status` false ise pazarlama mesajı önerilmez.
- Çözülmemiş şikayette önce çözüm, sonra gerekiyorsa teklif gelir.
- Müşteri mesajları kısa, şeffaf, faydalı ve saygılı olmalıdır.

## Sorun Giderme

Web ekranı veri hatası verirse:

```bash
source .venv/bin/activate
jupyter nbconvert --to notebook --execute notebooks/01_complaint_to_action_pipeline.ipynb --inplace
```

OpenAI yanıtı gelmiyorsa:

- `web/.env.local` içinde `OPENAI_API_KEY` olduğundan emin olun.
- Web sunucusunu yeniden başlatın.
- API anahtarı yoksa fallback çıktılar normal davranıştır.

Next.js cache hatası veya chunk/module hatası alırsanız:

```bash
cd web
rm -rf .next
npm run dev
```

## Sınırlamalar

- Veri eğitim ve demo amaçlıdır; gerçek müşteri davranışını temsil etmez.
- Risk skorları gerçek modelleme yerine sentetik/simüle edilmiş olabilir.
- Bu demo gerçek CRM, kampanya, çağrı merkezi veya reklam sistemlerine gönderim yapmaz.
- Aktivasyon işleri mock olarak oluşturulur.
- Gerçek kullanım için CRM, izin yönetimi, KVKK/hukuk kontrolü, ürün katalogları, fiyat koşulları, agent QA ve deneysel ölçüm altyapısı gerekir.
