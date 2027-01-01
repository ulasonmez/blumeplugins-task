# Değişiklik günlüğü

Yeni kayıtları en üste ekle. Her kayıt tarih, değişiklik/gerekçe, ilgili dosyalar, doğrulama ve varsa kalan sınırlamayı içermelidir. Yapılmamış işleri tamamlanmış gibi yazma; güncel mimariyi `PROJECT_GUIDE.md` içinde tut.

## 2027-01-01 — Güvenlik değişikliğinin tamamlanması

- Sohbet kuralı her üyeye başkasının mesajını değiştirme, silme ve başka adla yazma izni veriyordu. Üyeler artık yalnızca kendi adıyla mesaj yazabilir, gönderilen mesaj değişmez ve silinmez. Kural testi eklendi.
- `npm audit fix` ile `websocket-driver`, `protobufjs` ve `semver` yamalandı. Üretim bağımlılıkları denetiminde açık kalmadı. `firestore-debug.log` depodan çıkarıldı ve emülatör günlükleri `.gitignore` içine alındı.
- Dosyalar: `firestore.rules`, `test/firestore.test.mjs`, `package-lock.json`, `.gitignore`, `src/app/roleplay-mods/page.tsx`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- TypeScript, Webpack üretim derlemesi, 5 kural testi ve 3 uçtan uca güvenlik testi yerel emülatörde geçti. ESLint 24 hata ve 14 uyarı bildirdi; güvenlikle ilgili değiller ve değiştirilmediler. Vercel ve canlı Firebase'e dağıtım yapılmadı.

## 2027-01-01 — Girişsiz URL rotası kaldırıldı

- `/api/youtuber-info` giriş istemeden, gönderilen herhangi bir adrese sunucudan istek atıyordu. Hiçbir ekran kullanmadığı için silindi.
- Dosyalar: `src/app/api/youtuber-info/route.ts` (silindi), `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`. TypeScript denetimi geçti.

## 2026-11-30 — Ana sayfa takviminin ay sınırları

- Video takvimi Ocak 2026 ile içinde bulunulan ay arasını gösterir. Ay okları aralığın uçlarında devre dışı kalır.
- İlgili dosyalar `src/components/VideoCalendar.tsx`, `docs/PROJECT_GUIDE.md` ve `docs/CHANGELOG.md`.
- Chrome’da örnek verilerle iki ay sınırı, yıl geçişi ve aylık video sayıları doğrulandı. Hedefli ESLint ve Webpack üretim derlemesi geçti. Canlı Firebase oturumuyla test yapılmadı.

## 2026-11-30 — Uygulama güvenliği ve Storage bağımlılığının kaldırılması

- Next.js ve ESLint yapılandırması 16.4.6'ya, gRPC 1.14.7'ye ve sharp 0.35.6'ya yükseltildi. Kullanılmayan URL rotası ve dosya bileşeni kaldırıldı. Storage yolu ve istemci ayarı çıkarıldı, Storage kuralları tüm istemci erişimini kapatıyor.
- Ekip girişinde sekme oturumu kullanılıyor. Firestore sorguları üyelik ve oluşturucu kapsamını uyguluyor. Üyelik, tarihler, sayaç, süre toplamı ve işlem geçmişi yazımları kimliği doğrulanmış sunucu işlemlerine taşındı. İstemciden ayrıcalıklı veya geçmişe yönelik doğrudan yazımlar kapatıldı.
- Roleplay özel notları Firestore'da kalıyor. Herkese açık JSON yalnızca öngörülen alanları sunuyor ve sürüm metnini `publicVersion` alanından alıyor. Genel önbellek yenileme action'ı kaldırıldı. Tarayıcı güvenlik başlıkları, HTTPS video hedefi ve tıklamayla açılan not görselleri eklendi.
- İlgili dosyalar `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `firebase.json`, `next.config.ts`, `package*.json`, kimlik ve plugin ekranları, `src/app/api/plugins/[id]/route.ts`, `src/lib/server/`, `test/`, `README.md` ve `docs/PROJECT_GUIDE.md`.
- Temiz npm kurulumu, TypeScript, Webpack üretim derlemesi ve yedi Firebase emülatörü testi geçti. Testler eski sayaç akışını ve yönetici değişikliğinin açık Roleplay JSON’a yansımasını kapsadı. Üretim bağımlılıkları denetiminde açık raporlanmadı. Yerel Turbopack geçici port açamadı. ESLint 25 hata ve 14 uyarı bildirdi. Aynı ESLint sürümüyle önceki kaynakta 36 hata ve 22 uyarı vardı.
- Chrome'da üretim commit'i, Vercel Standart Koruma, Firebase proje değişkeninin tüm ortamları kapsadığı, Auth kendi kendine kayıt ayarı ve Storage kurulum ekranı incelendi. Vercel dağıtımı, Firebase kuralları ve faturalandırma planı canlıda değiştirilmedi. Üretim geçişi sunucu kimliği, üyelik indeksi ve ayrı Preview Firebase yapılandırması gerektirir.

## 2026-11-27 — Ana sayfaya video takvimi

- Ana sayfaya, kullanıcının üye olduğu videolar için küçük bir aylık takvim eklendi: gün ızgarasında başlangıç/bitiş noktaları, ayda biten ve o ay başlayıp bitmeyen video sayıları, toplam biten sayısı ve plugin detayına giden liste. Superadmin takviminde de yalnızca kendi üyelikleri görünür; plugin listesinin görünürlüğü değişmedi.
- Dosyalar: `src/components/VideoCalendar.tsx`, `src/app/page.tsx`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: `tsc --noEmit`, yeni bileşende ESLint, `npm run build` geçti; `src/app/page.tsx` ESLint bulguları (4 hata, 3 uyarı) değişiklik öncesiyle aynı sayıda. Geçici bir önizleme sayfasında örnek veriyle ay geçişi, sayımlar, masaüstü ve mobil görünüm kontrol edildi (sayfa sonra silindi).
- Sınır: canlı oturum ve gerçek Firestore verisiyle, özellikle superadmin üyelik filtresi, elle test edilmedi.

## 2026-11-17 — Potansiyel videolar: başlık ve üst bar düzeni

- Kartlarda video başlığı gösterilir (eklerken ve eski kayıtlar için sayfa açılınca `noembed.com` ile çekilip `title` alanına yazılır; alınamazsa host). Ana sayfada sağ üst menü yalnızca `2xl` ekranda mutlak konumlanır, daha dar ekranlarda başlığın altında satır kırar; böylece başlıkla çakışma giderildi. Dosyalar: `src/app/page.tsx`, `src/app/potential-videos/page.tsx`.

## 2026-11-17 — Potansiyel videolar sayfası

- Ana sayfaya (yalnızca superadmin için) `Potansiyel Videolar` bağlantısı ve `/potential-videos` sayfası eklendi: yalnızca link ile video eklenir, YouTube küçük resimli grid, dnd-kit ile sürükleyip sıralama (`order`), karta tıklayınca video yeni sekmede açılır, silme. Veri `potentialVideos` koleksiyonundadır; `firestore.rules` okuma/yazmayı yalnızca superadmin'e verir.
- Dosyalar: `src/app/potential-videos/page.tsx`, `src/app/page.tsx`, `firestore.rules`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: `tsc --noEmit`, ESLint (yeni sayfa), `npm run build` ve `git diff --check` geçti. Sınır: Firestore kuralları git push ile yayınlanmaz, ayrıca deploy edilmelidir; canlı oturumla elle test yapılmadı.

## 2026-11-16 — Sayaç ve görev ekleme tepkisi

- Sayaç başlatma, duraklatma ve görev değiştirmede bağımsız Firestore okumaları paralelleştirildi. Görevdeki sayaç düğmesi tıklama anında geri bildirim verir. Saniye güncellemeleri süreyi gösteren bileşenlerle sınırlı ve eski sayaç belgesi de canlı izleniyor.
- Görev ekleme alanı gönderim anında temizlenir ve yazım sürerken tekrar Enter yeni kayıt açmaz. Yazım hatasında alan boşsa taslak geri gelir. Görev ve sayaç işlemleri geçmiş kaydının tamamlanmasını beklemez.
- Dosyalar: `src/app/plugin/[id]/page.tsx`, `src/components/ActiveTimerBar.tsx`, `src/components/TodoItem.tsx`, `src/components/TodoTimer.tsx`, `src/components/UserTodoSection.tsx`, `src/hooks/useActiveTimer.ts`, `src/lib/timeTracking.ts`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Üretim derlemesi, TypeScript ve diff kontrolü geçti. Hedefli ESLint mevcut hataları bildirdi. Chrome ve yerel Firestore ile art arda Enter'ın tek görev oluşturduğu, reddedilen yazımda taslağın geri geldiği ve sayaç başlatma geri bildiriminin hemen gösterildiği doğrulandı. Her okumaya 750 ms gecikme eklendiğinde üç ilk okuma paralel başladı ve sayaç yaklaşık 0,82 saniyede onaylandı.
- Yerel Firestore emülatöründe aynı görev için eşzamanlı başlatma, görev değiştirme, tamamlama, manuel süre ekleme ve silme, eski sayaç kurtarma ve kayıt toplamları kontrol edildi. Canlı bağlantı süresi ölçülmedi.

## 2026-11-16 — İlk açılış yükü azaltıldı

- Plugin kartlarının ilerleme dinleyicileri ekranın yakınına gelince başlıyor. İlk kartın video görseli hemen, diğerlerinin görselleri tarayıcı yaklaşınca isteniyor. Üyelik görünürlüğü ve ilerleme hesabı mevcut akışını kullanıyor.
- Giriş ekranı Firestore'u yalnızca yeni hesap kaydı gerektiğinde yüklüyor. Storage dosya silme sırasında alınıyor. Kullanılmayan VT323 isteği kaldırıldı ve Geist Mono ön yüklemesi kapatıldı.
- Dosyalar: `src/app/page.tsx`, `src/app/auth/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/PluginCard.tsx`, `src/components/PluginList.tsx`, `src/components/PluginFileHandler.tsx`, `src/lib/firebase.ts`, `src/lib/firebaseAuth.ts`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: üretim derlemesi, TypeScript ve diff kontrolü geçti. Hedefli ESLint eski uyarı ve hataları bildirdi. Yerel Firebase emülatörleri ve Chrome ile giriş/kayıt, eski üyelik, üye olmayan kartın gizlenmesi, kaydırınca ilerlemenin gelmesi, canlı güncelleme, arama ve detay sayfasına geçiş doğrulandı.
- Yerel karşılaştırmada 30 kartlık listenin ilk ekranında ilerlemesi yüklenen kart sayısı 30'dan 9'a, istenen görsel sayısı 30'dan 21'e düştü. Webpack üretim çıktısında giriş ekranının ilk JavaScript yükü gzip ile yaklaşık %36 azaldı. Canlı Vercel gecikmesi ölçülmedi.

## 2026-10-22 — Dar görev kartlarında metin yerleşimi

- Görev satırındaki ekran genişliğine bağlı yerleşim, kart genişliğini izleyen container query ile değiştirildi. İçerik alanı 28 rem'den dar olduğunda sayaç ve işlem düğmeleri alt satıra geçer; dar üye panellerinde görev metninin harf harf dikey uzaması önlenir. İşlem grubu gerektiğinde kendi içinde de satır kırar.
- Dosyalar: `src/components/TodoItem.tsx`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: `npx tsc --noEmit`, `npx eslint src/components/TodoItem.tsx`, `npm run build` ve `git diff --check` geçti. Üretim CSS çıktısında 28 rem container query kuralları doğrulandı.
- Sınır: oturum gerektiren canlı görev listesinde görsel test yapılmadı; değişiklik yalnızca yerleşim sınıflarını etkiler.

## 2026-10-18 — Unutulan sayaç seçeneklerinin okunurluğu

- Kurtarma penceresindeki üç seçeneğin beyaz zemin üzerinde beyaz görünmesi düzeltildi. Seçilmemiş seçenekler koyu zemin/açık metin, seçili seçenekler yüksek kontrastlı renkli zemin kullanır; hover durumları da okunur kalır. Uzun metinler dar ekranlarda satır kırar. Devam düğmesinin hover zemini de koyulaştırıldı.
- Dosyalar: `src/components/ActiveTimerBar.tsx`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: `npx tsc --noEmit`, `npm run build` ve `git diff --check` geçti. Bileşen ESLint kontrolü mevcut dört `any` hatası ve kullanılmayan `router` uyarısı nedeniyle başarısız; bu satırlar değiştirilmedi.
- Sınır: oturum gerektiren canlı kurtarma penceresinde görsel test yapılmadı. Değişiklik yalnızca stillerdedir; süre hesaplama ve Firebase yazımları aynı kalır.

## 2026-10-03 — Plugin detayında mobil kullanım düzeni

- Mobil başlık iki satıra ayrıldı; plugin adı için alan açıldı. Üye panellerinin sabit yüksekliği ve iç görev listesi kaydırması mobilde kaldırıldı; sayfa akışında sonraki üyeye geçilebiliyor. Üye başlığı ve süre raporu kartları dar ekranlarda taşmadan okunacak şekilde düzenlendi.
- Dosyalar: `src/app/plugin/[id]/page.tsx`, `src/components/UserTodoSection.tsx`, `src/components/TimeReportDialog.tsx`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`.
- Doğrulama: `npx tsc --noEmit`, `npm run build` ve `git diff --check` geçti. Değişen dosyalarda ESLint çalıştırıldı; mevcut `any`/metin kaçışı hataları ve uyarıları nedeniyle temiz sonuç vermedi.
- Sınır: oturum gerektiren ekran için gerçek cihazda dokunmatik kaydırma testi yapılmadı.

## 2026-10-03 — Kalıcı yapay zekâ proje rehberi

- Yeni sohbetlerde proje rehberini okuma, ilgili kodu araştırma ve geliştirme sonrası dokümanları güncelleme kuralları eklendi.
- `main` dalındaki kaynak kod incelenerek konu/dosya haritası, ekran akışları, Firebase veri yolları ve Storage yazma koşulları, süre takibi uyumluluğu, Roleplay JSON akışı ve doğrulama sınırları belgelendi. Standart Next.js README'si projeye özgü başlangıç bilgileriyle değiştirildi.
- Dosyalar: `AGENTS.md`, `docs/PROJECT_GUIDE.md`, `docs/CHANGELOG.md`, `README.md`.
- Kapsam: yalnızca Markdown dokümantasyonu; uygulama kodu, bağımlılıklar, yapılandırma ve Firebase kuralları değiştirilmedi.
- Doğrulama: kaynak dosyalarla karşılaştırma, yerel bağlantı/dosya yolu kontrolü ve Git diff kapsam/boşluk kontrolü. Dokümantasyon değişikliği olduğundan lint/build ve uygulama testleri çalıştırılmadı.
- Sınır: canlı servisler doğrulanmadı. `test:rules` script'inin beklediği test dosyalarının depoda bulunmadığı rehbere işlendi.
