# Geliştirme Notları

Bu doküman iki web uygulaması için mevcut durumu, teknik kararları ve gelecekte eklenebilecek geliştirme başlıklarını özetler.

## 1. Turkcell HyperPersonalization Web Uygulaması

Konum: `web/`

### Mevcut Kapsam

- Next.js App Router ile geliştirilmiş operasyonel dashboard.
- CSV çıktılarından müşteri, şikayet, sentiment, risk ve next-best-action verilerini okur.
- Ana dashboard; metrikler, dağılımlar, filtrelenebilir müşteri aksiyonları ve seçili müşteri bağlamını gösterir.
- `/flow` ekranı, müşterinin çağrı merkezini aramasından temsilciye önerilen çıktıya kadar uçtan uca akışı simüle eder.
- `/agent` ekranı, mock veritabanından müşteri profili, analiz sonucu, temas geçmişi ve öneri kaydını ajan adımlarıyla çeker.
- OpenAI API entegrasyonu server-side route üzerinden yapılır; API anahtarı client tarafına gönderilmez.
- Çağrı merkezi temsilcisine gösterilen ana çıktılar Türkçeleştirildi.

### Önemli Teknik Kararlar

- Veri okuma `web/lib/data.ts` içinde tutuluyor.
- Agentic mock veri katmanı `web/lib/mock-agent-db.ts` içinde.
- Agentic orkestrasyon `web/lib/agent.ts` içinde.
- OpenAI çağrıları yalnızca API route içinde yapılıyor.
- `/api/flow` artık GPT’den serbest metin yerine yapılandırılmış Türkçe JSON bekliyor.
- Kural tabanlı karar hattı ana çıktı değil; teknik karar izi olarak ikincil bilgi.

### Mevcut Route’lar

- `/`: Dashboard ve ChatGPT destek paneli.
- `/flow`: Çağrı merkezi uçtan uca akış ekranı.
- `/agent`: Agentic veri çekme ve temsilci ekranı orkestrasyonu.
- `/api/dashboard`: CSV tabanlı dashboard verisi.
- `/api/ai`: Seçili müşteri için ChatGPT destek yanıtı.
- `/api/flow`: Çağrı akışı ve formatlı temsilci önerisi.
- `/api/agent`: Mock DB agentic veri orkestrasyonu.

### Gelecekte Eklenebilecekler

- Gerçek veritabanı bağlantısı:
  - Mock DB yerine PostgreSQL, BigQuery, Snowflake veya CRM veri katmanı.
  - `customer_profile`, `analysis_results`, `contact_history`, `recommendations` tabloları için repository katmanı.

- Kimlik ve rol yönetimi:
  - Çağrı merkezi temsilcisi, takım lideri, kampanya yöneticisi gibi roller.
  - Hassas müşteri verisi için rol bazlı maskeleme.

- Agentic araç katmanı:
  - Her ajan adımını gerçek tool/function call olarak modellemek.
  - Veri çekme, karar verme, guardrail kontrolü ve temsilci çıktısını ayrı izlenebilir run kayıtları olarak saklamak.

- Gözlemlenebilirlik:
  - Her OpenAI çağrısı için request id, model, token kullanımı, süre ve hata logları.
  - Agent run geçmişi ve replay ekranı.

- Geri bildirim döngüsü:
  - Temsilcinin öneriyi kabul/ret/değiştir aksiyonlarını kaydetmek.
  - Öneri kalitesi, çözüm oranı ve müşteri memnuniyeti metriklerini dashboard’a eklemek.

- Guardrail geliştirmeleri:
  - İzin, şikayet çözüm durumu ve kampanya yorgunluğu için merkezi politika motoru.
  - Regülasyon kuralları için versiyonlu policy dosyaları.

- Prompt ve çıktı yönetimi:
  - Prompt versiyonlama.
  - JSON schema validation.
  - GPT çıktısında eksik alan varsa otomatik tamamlama veya fallback üretimi.

- Daha iyi Türkçe temsilci dili:
  - Farklı ton seçenekleri: resmi, empatik, kısa, teknik, kriz dili.
  - Çağrı merkezi script formatı: açılış, teyit, çözüm, kapanış.

- Test kapsamı:
  - API route unit testleri.
  - Mock DB agent run testleri.
  - Playwright ile `/`, `/flow`, `/agent` smoke testleri.
  - OpenAI kapalıyken fallback davranışı testleri.

- Üretim hazırlığı:
  - Rate limit.
  - API key rotasyonu.
  - Error boundary.
  - Structured logging.
  - Dockerfile ve deployment pipeline.

## 2. Omnichannel Complaint-to-Action Demo

Konum: `/home/eren/Belgeler/omnichannel-complaint-to-action-demo`

### Mevcut Kapsam

- Ayrı dizinde hazırlanmış demo proje.
- Sentetik müşteri verisi, kural tabanlı NBA motoru ve temsilci çıktısı içerir.
- Streamlit/notebook demosu ve Next.js arayüzü bulunur.
- Müşteri seçimi, sinyal override, rule-based NBA, agent output ve copy-ready Gemini prompt gösterimi yapılır.

### Önemli Teknik Kararlar

- Demo proje ana uygulamadan bağımsız tutuldu.
- Gerçek API çağrısı yerine copy-ready Gemini / AI Studio prompt yaklaşımı kullanıldı.
- Kural motoru açıklanabilir ve demo sırasında kolay anlatılabilir şekilde tasarlandı.

### Gelecekte Eklenebilecekler

- Demo verisini senaryo bazlı genişletme:
  - Fatura şikayeti.
  - İnternet hız problemi.
  - İptal talebi.
  - Bayi deneyimi memnuniyetsizliği.
  - Kampanya yorgunluğu.

- Arayüz geliştirmeleri:
  - Senaryo seçici.
  - Öncesi/sonrası müşteri deneyimi akışı.
  - Temsilci ekranı ve yönetici ekranı ayrımı.

- Model entegrasyonu:
  - Gemini veya OpenAI API ile doğrudan çıktı üretimi.
  - Prompt kopyalama yerine server-side API route.

- Sunum modu:
  - Demo sırasında adım adım ilerleyen hikaye ekranı.
  - “Müşteri aradı”, “Sinyaller toplandı”, “NBA seçildi”, “Temsilci yanıtı üretildi” gibi kontrollü animasyonlu akış.

- Raporlama:
  - Seçilen aksiyonların dağılımı.
  - Güven bariyeri nedeniyle bastırılan satış önerileri.
  - Consent olmayan müşteriler.
  - Kampanya yorgunluğu yüksek segmentler.

- Kod kalitesi:
  - Kural motoru için testler.
  - Prompt builder için snapshot testleri.
  - Next.js UI için smoke testler.

## 3. Ortak Ürün Yol Haritası

### Kısa Vadeli

- `/flow` ekranında teknik karar izini daha küçük, kapatılabilir bir bölüm yapmak.
- GPT çıktısı için schema validation eklemek.
- Tüm CSV kaynaklı İngilizce değerleri merkezi çeviri sözlüğünden geçirmek.
- Agentic run sonucunu indirme veya kopyalama butonu eklemek.

### Orta Vadeli

- Mock DB katmanını gerçek veritabanı adapter yapısına dönüştürmek.
- Agent run geçmişini saklamak.
- Temsilci geri bildirimlerini toplamak.
- Dashboard’a “öneri kabul oranı” ve “şikayet çözüm oranı” metrikleri eklemek.

### Uzun Vadeli

- Gerçek çağrı merkezi entegrasyonu.
- CRM, IVR, kampanya yönetimi ve şikayet yönetimi sistemleriyle event-driven mimari.
- Model çıktıları için kalite değerlendirme paneli.
- İnsan onaylı agentic workflow.
- KVKK/GDPR uyumlu veri maskeleme ve audit trail.

## 4. Çalıştırma Notları

Ana uygulama:

```bash
cd /home/eren/Belgeler/Turkcell-HyperPersonalization/web
npm run dev -- --hostname 0.0.0.0
```

Build kontrolü:

```bash
cd /home/eren/Belgeler/Turkcell-HyperPersonalization/web
npm run build
```

OpenAI kullanımı için:

```text
web/.env.local içinde OPENAI_API_KEY tanımlı olmalı.
```

API anahtarı dokümana, loglara veya client tarafına yazdırılmamalıdır.
