# Veri Sözlüğü

Bu veri sözlüğü, IBM/Kaggle Telco Customer Churn veri setindeki kolonları iş diliyle açıklar. Amaç, teknik değişkenleri pazarlama, CRM, CX ve iş ekiplerinin kullanabileceği anlamlara çevirmektir.

| Kolon | Veri Tipi | Açıklama | Pazarlama / İş Anlamı |
|---|---:|---|---|
| `customerID` | Kategorik | Müşteri kimliği. | Analiz takibi için kullanılır; model özelliği olarak kullanılmaz. |
| `gender` | Kategorik | Müşteri cinsiyeti. | Demografik kırılım sağlar; sorumlu kullanım için tek başına hedefleme gerekçesi yapılmamalıdır. |
| `SeniorCitizen` | Sayısal / ikili | Müşterinin yaşlı müşteri segmentinde olup olmadığını gösterir. `1`: Evet, `0`: Hayır. | Deneyim, kanal tercihi ve destek ihtiyacı açısından yorumlanabilir; hassas ve ayrımcı kullanımdan kaçınılmalıdır. |
| `Partner` | Kategorik | Müşterinin partner/eş bilgisi. | Hane yapısı hakkında dolaylı sinyal olabilir; kampanya dilinde kişisel varsayımlara dönüştürülmemelidir. |
| `Dependents` | Kategorik | Müşterinin bakmakla yükümlü olduğu kişi olup olmadığı. | Hane ihtiyaçlarını anlamaya yardımcı olabilir; hassas kişiselleştirme yapılmamalıdır. |
| `tenure` | Sayısal | Müşterinin şirkette kaldığı ay sayısı. | İlişki olgunluğu ve erken dönem churn riski için en kritik değişkenlerden biridir. |
| `PhoneService` | Kategorik | Telefon hizmeti alıp almadığı. | Ürün portföyü genişliği ve çapraz ürün ilişkisi hakkında sinyal verir. |
| `MultipleLines` | Kategorik | Birden fazla telefon hattı olup olmadığı. | Çoklu hizmet kullanımı ve potansiyel paket ihtiyacını gösterir. |
| `InternetService` | Kategorik | İnternet hizmet türü: DSL, Fiber optic veya No. | Hizmet beklentisi, fiyat algısı ve teknik deneyim açısından önemli bir churn sürücüsü olabilir. |
| `OnlineSecurity` | Kategorik | Online güvenlik hizmeti durumu. | Dijital güven algısı ve ek güvenlik hizmeti ihtiyacını gösterir. |
| `OnlineBackup` | Kategorik | Online yedekleme hizmeti durumu. | Dijital hizmet kullanım derinliği hakkında sinyal verir. |
| `DeviceProtection` | Kategorik | Cihaz koruma hizmeti durumu. | Destek ve koruma odaklı değer önerileri için kullanılabilir. |
| `TechSupport` | Kategorik | Teknik destek hizmeti durumu. | Destek eksikliği churn riskini artırabilecek müşteri deneyimi sinyalidir. |
| `StreamingTV` | Kategorik | TV streaming hizmeti kullanımı. | Eğlence paketleri ve kullanım tabanlı tekliflerde segmentleme sinyali olabilir. |
| `StreamingMovies` | Kategorik | Film streaming hizmeti kullanımı. | İçerik odaklı paket ve değer algısı için kullanılabilir. |
| `Contract` | Kategorik | Sözleşme tipi: Month-to-month, One year, Two year. | Ayrılma kolaylığı ve bağlılık seviyesi için güçlü bir churn göstergesidir. |
| `PaperlessBilling` | Kategorik | Dijital fatura kullanımı. | Dijital kanal etkileşimi ve fatura deneyimi hakkında sinyal sağlar. |
| `PaymentMethod` | Kategorik | Ödeme yöntemi. | Ödeme sürtünmesi, manuel ödeme alışkanlığı ve otomatik ödeme fırsatları açısından yorumlanabilir. |
| `MonthlyCharges` | Sayısal | Aylık fatura tutarı. | Fiyat-değer algısı ve yüksek fatura hassasiyeti için temel göstergedir. |
| `TotalCharges` | Sayısal | Müşterinin bugüne kadarki toplam ödeme tutarı. | Müşteri ilişki değeri ve geçmiş gelir katkısı için yaklaşık gösterge olabilir. |
| `Churn` | Kategorik / hedef | Müşterinin ayrılıp ayrılmadığını gösterir. `Yes`: Ayrıldı, `No`: Ayrılmadı. | Model hedef değişkenidir; kampanya aksiyonları churn olasılığına göre tasarlanır. |

## Notebook İçinde Üretilen Değişkenler

| Kolon | Veri Tipi | Açıklama | Pazarlama / İş Anlamı |
|---|---:|---|---|
| `ChurnBinary` | Sayısal / ikili | `Churn` değişkeninin modelleme için 1/0 halidir. | Churn tahmin modelinin hedef değişkenidir. |
| `tenure_group` | Kategorik | `0-6`, `7-24`, `24+` ay müşteri grupları. | Yeni, orta dönem ve sadık müşteri yaşam evrelerini temsil eder. |
| `monthly_charge_group` | Kategorik | Düşük, orta ve yüksek aylık ücret grupları. | Fiyat hassasiyeti ve fatura optimizasyonu ihtiyacını anlamaya yardımcı olur. |
| `has_security_services` | Sayısal / ikili | Online güvenlik hizmeti varsa `1`, yoksa `0`. | Güvenlik hizmeti kapsamını özetler. |
| `has_support_services` | Sayısal / ikili | Teknik destek hizmeti varsa `1`, yoksa `0`. | Destek kapsamını özetler. |
| `num_services` | Sayısal | Kullanılan hizmet sayısı. | Ürün genişliği, bağlılık ve paketleme potansiyeli hakkında sinyal verir. |
| `is_month_to_month` | Sayısal / ikili | Ay-ay sözleşmeli müşteri ise `1`. | Ayrılma kolaylığını özetleyen model özelliğidir. |
| `is_auto_payment` | Sayısal / ikili | Otomatik ödeme yöntemi kullanılıyorsa `1`. | Ödeme kolaylığı ve sürtünme azalması hakkında sinyal verir. |
| `estimated_customer_value` | Sayısal | `tenure * MonthlyCharges`. | Basit, yaklaşık müşteri değer göstergesidir; gerçek CLV değildir. |
| `churn_probability` | Sayısal | Modelin ürettiği churn olasılığı. | Müşteri bazlı risk önceliklendirmesi için kullanılır. |
| `risk_band` | Kategorik | Low, Medium, High, Critical risk bandı. | CRM ve kampanya aksiyonlarını sadeleştiren karar katmanıdır. |
| `key_risk_reason` | Metin | Müşteri profiline göre ana risk nedenleri. | Danışman ve kampanya ekiplerine açıklanabilir aksiyon gerekçesi verir. |
| `recommended_action` | Metin | Müşteri profiline göre önerilen aksiyon. | Model skorunu pazarlama uygulamasına çevirir. |

## Sorumlu Kullanım Notları

- Demografik değişkenler tek başına ayrımcı hedefleme için kullanılmamalıdır.
- Churn olasılığı müşteriyi etiketlemek için değil, daha iyi deneyim ve destek tasarlamak için kullanılmalıdır.
- Model çıktısı nedensellik kanıtı değildir.
- Gerçek Telco kullanımında izin/consent yönetimi, kampanya geçmişi, şikayet kayıtları, NPS ve kanal tercihleri ile birlikte değerlendirilmelidir.
