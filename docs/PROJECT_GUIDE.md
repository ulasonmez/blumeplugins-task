# Blume Plugins — Proje rehberi

Son kaynak incelemesi: 2027-01-01. Bu doküman depo kodundan çıkarılmıştır; canlı Firebase/Vercel yapılandırmasının denetimi değildir. İlgili davranış değiştiğinde ilgili bölüm ve inceleme tarihi güncellenmelidir.

## 1. Amaç ve mimari

Blume Plugins, plugin geliştiren ekiplerin üyelerini, görevlerini, notlarını, ilerlemesini ve çalışma sürelerini izlediği bir web uygulamasıdır. Ayrıca Roleplay Mods video listesi yönetilir ve dış tüketicilere JSON olarak sunulur.

- Next.js `16.4.6`, React/React DOM `19.2.3`, TypeScript 5; App Router altında `src/app/`.
- Firebase JS SDK, tarayıcıdaki Authentication ve Firestore dinleyicilerini sağlar. Firebase Admin SDK, sunucuda kimliği doğrular ve üyelik, tarih, süre ve işlem geçmişi yazımlarını yürütür.
- Tailwind CSS 4, Radix tabanlı `src/components/ui/`, Lucide ikonları ve sürükle-bırak için dnd-kit.
- `next.config.ts` içinde React Compiler açıktır. TypeScript strict modu açıktır; `@/*` alias'ı `src/*` yoluna gider. Bazı mevcut modeller yerel tipler veya `any` ile tutulur.
- Depoda `package-lock.json` bulunur; komutlarda npm kullanılır. Kesin bağımlılık sürümlerinin kaynağı lock dosyasıdır.
- `src/lib/firebaseAuth.ts` tarayıcı oturumunu sekme oturumuna bağlar. `src/lib/firebase.ts` Firestore'u long polling ile başlatır. `src/lib/server/firebase.ts` sunucuya özel Admin bağlantısını oluşturur. Firebase Storage uygulamadan çıkarıldı.

## 2. Konu → dosya haritası

Yollar depo köküne göredir. Önce kullanıcının ifadesine uyan satırı bul, sonra dosyayı ve ilişkili çağrıları oku.

| Kullanıcının bahsettiği konu | İlk incelenecek dosyalar | İlişkili alanlar |
| --- | --- | --- |
| Giriş, ekip profili, kullanıcı adı, şifre | `src/app/auth/page.tsx`, `src/hooks/useTeamSession.ts` | `src/lib/firebaseAuth.ts`, `src/lib/team.ts`, `firestore.rules` → `users` |
| Ana sayfa, plugin ekleme, arama, görünürlük | `src/app/page.tsx` | `plugins`, `members`, `firestore.indexes.json` |
| Ana sayfa video takvimi, aylık biten/bitmeyen video sayısı | `src/components/VideoCalendar.tsx`, `src/app/page.tsx` → `memberPlugins` | `plugins.startDate/endDate`, üyelik |
| Plugin kartı, video görseli, isim/link düzenleme, plugin silme | `src/components/PluginCard.tsx` | `src/components/PluginList.tsx`, `firestore.rules` |
| Plugin sıralaması, kart sürükleme | `src/components/PluginList.tsx`, `src/app/page.tsx` → `handleReorder` | `plugins.order` |
| Plugin detay, üye ekleme/çıkarma, owner, erişim | `src/app/plugin/[id]/page.tsx` | `src/app/api/plugins/[id]/route.ts`, `firestore.rules` |
| Başlangıç/bitiş tarihi, plugin ilerlemesi | `src/app/plugin/[id]/page.tsx`, `src/components/PluginCard.tsx` | `src/components/UserTodoSection.tsx` |
| Görev ekleme, kopyalama, sıralama, üye paneli | `src/components/UserTodoSection.tsx` | `src/components/TodoItem.tsx`, `plugins/{id}/todos` |
| Görev düzenleme, tamamlama, tekrar açma, silme | `src/components/TodoItem.tsx` | `src/lib/timeTracking.ts`, `src/lib/server/timeTracking.ts` |
| Görev notu, kişisel/üye notu | `src/components/UserTodoSection.tsx` | `todos.notes`, `plugins/{id}/notes/{uid}`, `src/components/LinkifiedText.tsx` |
| Sayaç başlat/duraklat, manuel süre | `src/components/TodoTimer.tsx`, `src/lib/timeTracking.ts` | `src/hooks/useActiveTimer.ts`, `src/types/timeTracking.ts`, `firestore.rules` |
| Alttaki aktif sayaç, unutulmuş sayaç, süre kurtarma | `src/components/ActiveTimerBar.tsx`, `src/lib/timeTracking.ts` | `src/app/plugin/[id]/page.tsx`, `src/hooks/useActiveTimer.ts` |
| Süre geçmişi, süre kaydı silme, toplam süre | `src/components/TimeDetailsDialog.tsx`, `src/lib/timeTracking.ts` | `src/lib/timeFormatting.ts`, `timeEntries` |
| Plugin/üye çalışma süresi raporu | `src/components/TimeReportDialog.tsx` | Detay sayfasından gelen `todos` ve `members` |
| İşlem geçmişi, log | `src/lib/server/pluginAccess.ts`, `src/app/plugin/[id]/page.tsx` | `plugins/{id}/logs` |
| Ortak not defteri, otomatik kayıt | `src/components/SharedNotepad.tsx` | `system/shared_notepad`, `src/app/page.tsx` |
| Link, Markdown benzeri metin, görsel, tablo gösterimi | `src/components/LinkifiedText.tsx` | Görev/üye notları ve ortak not defteri; özel ayrıştırıcı |
| Roleplay Mods ekle/düzenle/sil/sırala | `src/app/roleplay-mods/page.tsx` | `roleplayMods`, `firestore.rules` |
| Roleplay JSON, dış liste, cache yenileme | `src/app/roleplay-mods.json/route.ts` | `src/lib/server/roleplay.ts`, yönetim sayfası |
| Potansiyel videolar (yalnızca superadmin) | `src/app/potential-videos/page.tsx` | `potentialVideos`, `firestore.rules`, `src/app/page.tsx` bağlantısı |
| Sohbet ve eski accordion kart | `src/components/PluginChat.tsx`, `src/components/PluginCardAccordion.tsx` | Mevcut sayfalara bağlı değiller |
| Renk, font, mobil görünüm, ortak UI, bildirim | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/`, `src/components/Toaster.tsx` | Bileşenlerdeki Tailwind sınıfları, `src/lib/utils.ts` |
| Firebase bağlantısı, izin hatası, depolama | `src/lib/firebaseAuth.ts`, `src/lib/firebase.ts`, `firestore.rules`, `storage.rules`, `firebase.json` | İlgili UI sorgusu/yazımı ve ortam değişkenleri |
| Build, lint, paketler, alias | `package.json`, `package-lock.json`, `next.config.ts`, `eslint.config.mjs`, `tsconfig.json` | `postcss.config.mjs`, `components.json` |

Arama örnekleri:

```bash
rg -n 'startTimer|pauseTimer|useActiveTimer' src
rg -n 'collectionGroup|canManagePlugin|pluginAccess' src firestore.rules
rg -n 'getPublicRoleplayMods|roleplayMods' src firestore.rules
rg -n 'PluginChat|PluginCardAccordion|youtubeUrl' src
```

## 3. Route ve ekran akışları

| URL | Kaynak | Mevcut davranış |
| --- | --- | --- |
| `/auth` | `src/app/auth/page.tsx` | Yönetici tarafından açılmış ekip hesabıyla giriş |
| `/` | `src/app/page.tsx` | Oturum kontrolü, video takvimi, plugin listesi, arama, ekleme ve sıralama |
| `/plugin/[id]` | `src/app/plugin/[id]/page.tsx` | Üyelik kontrolü, üye görev panelleri, tarihler, loglar, süre raporu ve aktif sayaç; mobilde sayfa boyunca, masaüstünde panel listesinde kaydırma |
| `/potential-videos` | `src/app/potential-videos/page.tsx` | Yalnızca superadmin: link ekleme, grid, sürükleyerek sıralama, tıklayınca videoyu yeni sekmede açma, silme. Diğer kullanıcılar `/` adresine yönlendirilir |
| `/roleplay-mods` | `src/app/roleplay-mods/page.tsx` | Admin video listesi yönetimi |
| `/roleplay-mods.json` | `src/app/roleplay-mods.json/route.ts` | Herkese açık `GET`; sıralı `{ videos: [...] }` çıktısı |
| `/api/plugins/[id]` | `src/app/api/plugins/[id]/route.ts` | Firebase ID token, ekip profili ve plugin erişimi isteyen tarih, üyelik, görev ve süre işlemleri |

### Kimlik, üyelik ve görünürlük

- Giriş, adı küçük harfe çevirecek şekilde `src/lib/teamIdentity.ts` içindeki kurallarla `@plugin-tasks.local` adresi üretir. Ekip yöneticisi Auth hesabını ve aynı UID ile `users/{uid}` profilini açar. Tarayıcı yalnızca kendi profilini okur. İstemciye profil oluşturma, değiştirme veya kullanıcı dizinini listeleme izni verilmez.
- UI, Firestore ve sunucu yönetici rolü için korumalı ekip profilini kullanır. Mevcut profillerde `Ulas` superadmin, `Emir` admin rolünü taşır. Auth ekran adı yetkilendirmede kullanılmaz. Sunucu mutasyonları ID token'ını ve iptal durumunu doğrular.
- Ana sayfada superadmin tüm pluginleri okur. Diğer hesaplar kendi oluşturduklarını ve `members` koleksiyon grubu sorgusuyla kendi üyeliklerini okur. Üyeliğin kaynağı `members/{uid}` belgesidir. Tarih, sıralama, isim/link ve üyelik işlemlerinin izinleri ayrı ayrı tanımlanır. Sıralama superadmin, tarih değişikliği erişimi olan ekip üyesi, üye ekleme/çıkarma da plugin yönetimi rolü gerektirir.
- Plugin ve oluşturucu üyeliği tek Firestore batch'inde oluşturulur. Üye araması, yetkili işlem sırasında sunucuda normalleştirilmiş kullanıcı adıyla tek hesabı bulur. Üye ekleme/çıkarma ve işlem kaydı aynı transaction'dadır. Eski plugins belgelerindeki `memberUids` alanı göz ardı edilir. Alt belgesi eksik olan eski oluşturucu pluginine erişebilir ve owner belgesini onarır.

### Video takvimi

- Takvim içinde bulunulan ayda açılır. Ay okları Ocak 2026 ile içinde bulunulan ay arasında gezinir ve aralığın uçlarında devre dışı kalır.
- Ana sayfadaki `VideoCalendar`, kendi üyelik belgelerine göre çalışır. Normal kullanıcının eski oluşturucu kayıtları da dahil edilir. Arama kutusu takvimi etkilemez.
- Kaynak, plugin detayındaki `startDate` / `endDate` (`YYYY-MM-DD` metni) alanlarıdır; görev ilerlemesi kullanılmaz. `endDate` doluysa video bitmiş sayılır.
- Seçilen ayda "bitti": `endDate` o aydadır (önceki ayda başlamış olabilir). "Bitmedi": o ayda başlamış ve o ay içinde bitmemiştir (`endDate` yok veya sonraki bir ayda). Bitmemiş video sonraki aylara taşınmaz. "Toplam biten", `endDate` dolu tüm üyelik videolarıdır; tarihsiz videolar listelenmez.

### Görev ve ilerleme

- Detay sayfası görevleri `createdByUid` ile mevcut üyelerin panellerine dağıtır. `UserTodoSection` görev ekler, başka üyelerin görev metinlerini kullanıcının kendi listesine kopyalar, sıralar ve notları yönetir.
- Yeni görev gönderildiğinde giriş alanı hemen temizlenir. Aynı paneldeki sunucu yazımı sürerken yeniden gönderim engellenir. Yazım reddedilirse hata gösterilir ve alan boşsa gönderilen taslak geri gelir.
- Mobil plugin detayında başlık ve araçlar ayrı satırlara yerleşir; üye panelleri içerikleri kadar uzar ve sayfa tek bir akışta kayar. `md` ve üzerindeki sütunlu görünümde panel listesi ile görev listeleri kendi alanlarında kayar. Mobil süre raporu değerleri satır kırar ve rapor penceresi dikey kayar.
- Görev satırları ekran yerine kendi kart genişliğine göre düzenlenir (`TodoItem` container query). Kartın içerik alanı 28 rem'den darsa sayaç ve işlem düğmeleri metnin altına geçer; böylece masaüstündeki dar üye panellerinde de metin harf harf sıkışmaz.
- Kopyalama yeni, tamamlanmamış görev üretir; eski notları ve süreleri kopyalamaz. Görev notu todo belgesinde, üye notu ayrı `notes/{uid}` belgesindedir. Üye notları kurallarda diğer üyelere de okunabilir; gizli not olarak varsayma.
- `TodoItem`, tamamlamayı `completeTodoWithTimerCheck`, silmeyi `deleteTodoSafely` üzerinden yapar. Tekrar açma `completed` / `completedAt` alanlarını günceller. Aktif sayaç varken UI görev silmeyi engeller.
- Kart ve detay sayfasındaki plugin ilerlemesi, görevi olan mevcut üyelerin tamamlanma oranlarının eşit ağırlıklı ortalamasıdır. Tüm görevlerin tek bir tamamlanma oranı değildir. Bu hesap iki yerde bulunduğundan değişiklikte ikisini de incele.
- Ana sayfada her kart, ekrana 300 piksel yaklaştığında ilerleme için gereken görevleri ve üye listesini dinlemeye başlar. Dinleyiciler kart listeden çıkana kadar canlı kalır. İlk kartın video görseli hemen, diğer kartların görselleri tarayıcının gecikmeli yüklemesiyle istenir.
- Sunucu, plugin tarih ve üyelik işlemleri ile görev ve sayaç değişikliklerini doğrulanmış UID, profil adı ve sunucu zamanıyla kaydeder. Detay sayfası işlem geçmişini tarihe göre gruplar. İstemci yeni kayıt ekleyemez, mevcut kayıtları düzenleyemez veya silemez.

### Süre takibi

- Tarayıcı çağrıları `src/lib/timeTracking.ts` üzerinden `/api/plugins/[id]` rotasına gider. Sayaç, süre kaydı, görev toplamı ve geçmiş kaydı `src/lib/server/timeTracking.ts` tarafından transaction içinde yazılır.
- Aktif sayaç anahtarı `activeTimers/{uid}_{pluginId}`: kullanıcı başına **plugin içinde** tek aktif sayaç. Farklı pluginlerde ayrı sayaçlar olabilir. Eski `activeTimers/{uid}` belgeleri ilgili plugin eşleşmesiyle desteklenir; bu uyumluluğu yanlışlıkla kaldırma.
- `startTimer` yalnızca görev sahibinin sayacını başlatır. Aynı görevde tekrar başlatma etkisizdir. Aynı plugin içinde görev değiştirildiğinde mevcut süre kapanıp yeni kayıt açılır; işlemler Firestore transaction kullanır.
- İşlemler plugin üyeliğini, görev sahibini ve varsa ilgili sayacın kayıt referansını kontrol eder. Elle eklenen süre 1 saniye ile 31 gün arasında, tam saniye olmalıdır.
- Başka göreve geçişte mevcut sayaç 8 saatten eskiyse veya yerel takvim günü değişmişse servis kurtarma gerektiren hata üretir. `ActiveTimerBar` otomatik kurtarma penceresini 8 saat eşiğinde açar; iki koşul aynı değildir.
- Kurtarma penceresindeki üç seçenek açık metin ve koyu zemin kullanır; seçili durumlar renkli zeminle ayrılır, uzun seçenek metinleri dar ekranlarda satır kırar.
- `useActiveTimer` önce plugin kapsamındaki sayaç belgesini dinler. Bu belge yoksa eski kullanıcı belgesini dinler ve yalnızca plugin eşleştiğinde kullanır. `useElapsedSeconds` saniye güncellemesini aktif görev satırının sayaç alanı, üye panelindeki süre özeti ve alttaki sayaç çubuğuyla sınırlar. Saniye güncellemeleri Firestore'a yazılmaz.
- Kayıt tipleri `timer`, `manual`, `recovery`; durumlar `running`, `completed`. Tamamlanan kayıtlar todo üzerindeki `timerTrackedSeconds`, `manualTrackedSeconds`, `totalTrackedSeconds`, `timeEntryCount`, `lastTrackedAt` özetlerini etkiler. `recovery`, sayaç toplamına dahildir. Toplamlar ile detay kayıtları birlikte ele alınmalıdır.
- `baseTrackedSeconds` çalışan sayaç başladığındaki kaydedilmiş toplamı saklar. Canlı süreyi eklerken kullanıcı/plugin/görev kapsamını kontrol et; kaydedilmiş süreyi iki kere toplama.
- `TimeDetailsDialog` kayıt geçmişini dinler; manuel ekleme/silme sunar. Geliştirme modunda detay kayıtlarıyla özetler uyuşmadığında konsola uyarı yazar.
- `TimeReportDialog` kaydedilmiş todo toplamlarını kullanır; canlı sayacı ayrıca toplamaz. Eski üyelerin süreli görevlerini ayrı grupta gösterebilir. Görev silme işlemi 400 kayıtlık sayfalar halinde ilerler. Büyük görevler silinmeye başladığında sayaç ve görev yazımları kilitlenir. Silme yarıda kalırsa aynı işlem tekrar çağrılabilir.

### Roleplay Mods ve JSON çıktısı

- Yöneticiler `roleplayMods` koleksiyonunu `order` artan sırada dinler. Ekleme, silme ve sıralama mevcut liste düzenini günceller.
- `/roleplay-mods.json` herkese açık ve CORS erişimine açıktır. Sunucu, admin bağlantısıyla okur ve yalnızca `{ "videos": [{ "title": "...", "videoUrl": "...", "version": "...", "badge": "..." }] }` sözleşmesini döndürür. `version`, yeni `publicVersion` alanından gelir. Özel Note / README alanı Firestore'da saklanır. Eski bir kaydın `publicVersion` alanı henüz doldurulmadıysa dışarıya boş metin gider.
- Sunucu verisi ve paylaşılan HTTP önbelleği 30 saniyelik süreler kullanır. JSON güncellemesi bunu izler. Firestore okuması başarısız olursa rota önbelleğe alınmayan 503 döndürür.

### Ortak notlar ve harici bağlantılar

- `SharedNotepad` ana sayfada adminlere açılır ve `system/shared_notepad` belgesini dinler. Notların Markdown görselleri, tıklanınca açılan bağlantı olarak gösterilir. Video alanlarında HTTPS YouTube bağlantıları, yeni sekmelerde `noopener noreferrer` kullanılır.
- `next.config.ts` çerçevelemeyi engeller, MIME ve yönlendiren başlıklarını ayarlar. Diğer CSP kaynak kısıtları üretim derlemesinde Report-Only olarak çalışır.
- `PluginChat` ve `PluginCardAccordion` mevcut sayfalardan kullanılmıyor. Eski YouTuber URL rotası ve dosya bileşeni kaldırıldı. `youtubers` ve `youtubers_members` için etkin yönetim sayfası bulunmuyor.

## 4. Firebase veri haritası

Bu tablo tam bir şema doğrulayıcısı değildir; okuma/yazım noktalarını bulmak içindir. Eski belgelerde bazı alanlar bulunmayabilir.

| Firestore yolu | Başlıca içerik | Kaynak |
| --- | --- | --- |
| `users/{uid}` | `displayName`, üretilen `email`, `createdAt` | Auth sayfası, üye araması, yetki kuralları |
| `plugins/{pluginId}` | `name`, `videoUrl`, `description`, `createdByUid/Name`, `createdAt`, `order`, `startDate/endDate` | Ana sayfa, kart, detay sayfası |
| `plugins/{pluginId}/members/{uid}` | `uid`, `displayName`, `role` (`owner`/`member`), `joinedAt` | Plugin oluşturma ve üye yönetimi |
| `plugins/{pluginId}/todos/{todoId}` | `text`, oluşturan kullanıcı, `completed`, zamanlar, `notes`, `order`, süre özetleri | Üye paneli, görev satırı, süre servisi |
| `plugins/{pluginId}/todos/{todoId}/timeEntries/{entryId}` | `TimeEntry`; kaynak, durum, başlangıç/bitiş, saniye, kullanıcı | `src/types/timeTracking.ts`, süre servisi |
| `activeTimers/{uid}_{pluginId}` | `ActiveTimer`; kullanıcı/plugin/görev/kayıt kimlikleri, başlangıç, `baseTrackedSeconds` | Süre servisi ve hook; eski `{uid}` desteği de var |
| `plugins/{pluginId}/notes/{uid}` | `content`, `updatedAt` | Üye notları |
| `plugins/{pluginId}/logs/{logId}` | `action`, `details`, `uid`, `userName`, `timestamp` | `writeActivity` |
| `system/shared_notepad` | `content`, `lastUpdated` | Ortak not defteri |
| `potentialVideos/{id}` | `url`, `title` (noembed.com'dan istemci çeker; yoksa host gösterilir), `order`, `createdAt`; yalnızca superadmin okur/yazar | Potansiyel videolar sayfası |
| `roleplayMods/{modId}` | `title`, `videoUrl`, özel `version`, `publicVersion`, `badge`, `order` | Roleplay yönetimi ve JSON route'u |
| `plugins/{pluginId}/messages/{messageId}` | `text`, `senderId`, `senderName`, `createdAt`; üye yalnızca kendi adına yazar, gönderilen mesaj değişmez ve silinmez | Şu an bağlı olmayan `PluginChat` |
`storage.rules` tüm istemci erişimini kapatır. Uygulama herhangi bir Cloud Storage yükleme veya indirme akışı içermez.

## 5. Kurulum ve doğrulama

### Yerel çalıştırma

1. `npm ci` ile lock dosyasındaki bağımlılıkları kur.
2. `.env.local` içinde `src/lib/firebaseAuth.ts` tarafından kullanılan aşağıdaki değişkenleri ilgili Firebase projesinden sağla. Değerleri Git'e ekleme; `.env*` ignore edilir.
3. `npm run dev` ile geliştirme sunucusunu başlat; varsayılan adres `http://localhost:3000`.

Gerekli değişken adları:

```text
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID
```

Sunucu mutasyonları ve Roleplay JSON için aynı projeye ait Application Default Credentials veya ortamda `FIREBASE_ADMIN_CLIENT_EMAIL` ile `FIREBASE_ADMIN_PRIVATE_KEY` gerekir. Bunlar sunucu değişkenleridir. Vercel Preview'da uygulamanın genel Firebase değişkenleri de sunucu kimliği de ayrı test projesine ait olmalıdır. Tarayıcı yerelde kendiliğinden emülatöre bağlanmaz.

### Güvenlik dağıtımı

1. Yayımdan önce mevcut ekip profillerini ve iki yönetici rolünü doğrula. Yeni hesap için Auth kaydı ve aynı UID'de yönetici tarafından açılan Firestore profili gerekir. Firebase Auth konsolunda kendi kendine hesap açma açık kalsa bile yeni bir hesap Firestore ekip profili oluşturamaz.
2. `firestore.indexes.json` içindeki `members.uid` koleksiyon grubu indeksini önce oluştur ve hazır olmasını bekle. Eski ve kullanılmakta olan bir üye belgesinde `uid` eksikse veya belge kimliğiyle uyuşmuyorsa, yönetici doğrulamasıyla belgenin gerçek UID'sini düzelt. Güvenilir üyelik kaynağı olarak eski `memberUids` dizisini kullanma.
3. Ayrı Firebase test projesinde API kimliği, Firestore kuralları, Roleplay JSON ve CSP raporlarını kontrol et. Uygulama sürümü ile üretim Firestore kurallarını birlikte yayınla. Eski istemci yazımları yeni kurallarla reddedilir. Roleplay yönetiminden yalnızca dışarıya açık olması onaylanan sürüm metinlerini `Public version` alanına kaydet.
4. Storage kurulmamış bir projeye yeni bucket açma. Başka bir ortamda eski bucket kullanılıyorsa önce bağımlılıklarını doğrula, sonra kapalı Storage kurallarını o ortamda yayımla.

### Kontroller

| Komut | Amaç |
| --- | --- |
| `npm run dev` | Yerel Next.js geliştirme sunucusu |
| `npm run lint` | ESLint kontrolü |
| `npm run build` | Üretim derlemesi. Yerel ortam Turbopack portunu engelliyorsa `npm run build -- --webpack` kullanılabilir. |
| `npm start` | Başarılı derleme sonrası üretim sunucusu |
| `npm run test:rules` | Demo Firestore projesinde üyelik, veri erişimi ve değişiklik kuralları |
| `npm run test:security` | Başarılı üretim derlemesi sonrası Auth/Firestore emülatörlerinde sunucu izinleri, süre tutarlılığı ve Roleplay JSON |

Emülatörler `firebase.json` içinde Firestore için 8080, Auth için 9099 kullanır. Yerel emülatörün `firestore-debug.log` değişikliklerini göreve dahil etme.

## 6. Bu rehberi güncel tutma

Çalışma kuralları için [AGENTS.md](../AGENTS.md), yapılan işler için [değişiklik günlüğü](CHANGELOG.md), kısa kurulum için [README](../README.md) kullanılır. Davranış veya doğrulama değiştiğinde ilgili bölümü ve dosya haritasını güncelle.
