HELLSTARS - KURULUM
===================

1) MÜZİK EKLEME.
   Müzik dosyanızın adını tam olarak  music.mp3  yapın ve "assets" klasörüne koyun:

       assets/music.mp3

   Dosya adında büyük/küçük harf önemlidir (Music.mp3 veya music.MP3 çalışmaz).
   Windows dosya uzantılarını gizliyorsa adın "music.mp3.mp3" olmamasına dikkat edin.
   Dosya yoksa site yine çalışır, sadece ses olmaz.

2) DISCORD PROFİL KARTI
   Kartta gösterilen kullanıcı app.js dosyasının başındaki satırdan değiştirilir:

       const DISCORD_USER_ID = "228971558972948491";

   Kullanıcı ID'si almak için: Discord > Kullanıcı Ayarları > Gelişmiş >
   Geliştirici Modu'nu açın, sonra profile sağ tıklayıp "Kullanıcı ID'sini Kopyala"
   deyin.

   ÖNEMLİ: Canlı avatar, durum ve aktivite için o kişinin Lanyard Discord
   sunucusuna (discord.gg/lanyard) katılmış ve orada kalıyor olması gerekir.
   Katılmadıysa kart sabit isim, yıldız avatar ve "offline" gösterir.
   Veri 10 saniyede bir yenilenir. Yedek isim app.js içindeki FALLBACK_NAME'dir.

   Kartta canlı olarak görünenler:
   - Spotify'da o an dinlenen parça ve sanatçı (dinleme bitince kalkar). Spotify'ın
     Discord hesabına bağlı ve profilde gösterilmesi açık olmalıdır.
   - Avatar: Discord'da değişince sayfa yenilenmeden güncellenir (hareketli avatar
     desteklenir; "hareketi azalt" ayarında sabit kare gösterilir).
   - Rozetler, Lanyard yanıtındaki discord_user.public_flags değerine göre her
     yenilemede güncellenir. Discord'un resmi SVG dosyaları assets/badges içinde
     yerel olarak bulunur. Görsel yüklenemezse rozetin adı gösterilir.
   - Desteklenenler: Discord Staff, Partnered Server Owner, HypeSquad Events,
     HypeSquad Bravery / Brilliance / Balance, Bug Hunter Level 1 / 2,
     Early Supporter, Early Verified Bot Developer ve Moderator Programs Alumni.
   - Lanyard, kullanıcıya ait rozet kimliklerini ve ikonlarını listelemez.
     Nitro, sunucu takviyesi, Quests, Orbs ve Game Time sahipliği bu veriden
     doğrulanamaz. Early Supporter geçmiş bir ödüldür, güncel Nitro üyeliği değildir.
   - Kaynaklar:
     https://docs.discord.com/developers/resources/user#user-flags
     https://github.com/Phineas/lanyard#readme
     https://support.discord.com/hc/en-us/articles/44369363856663
     Orijinal görseller: https://discord.com/assets/ + assets/badges içindeki dosya adı.

3) FONTLAR (assets/fonts klasöründe, internetten yüklenmez)
   - Cru Jones (başlık ve şerit yazıları): bu ZIP'teki assets/fonts/cru-jones.ttf
     DEMO sürümüdür ve yalnızca bilgisayarınızda YEREL ÖNİZLEME amacıyla
     verilmiştir. Siteyi web'e koymadan önce fontun sahibinden (BLKBK) web
     kullanım izni / web lisansı almanız GEREKİR. Dosyada "All rights reserved"
     yazar, gömme izni yalnız önizleme/baskıdır; web yayın hakkı doğrulanmadı.
     İzniniz yoksa yüklemeden önce assets/fonts/cru-jones.ttf dosyasını silin;
     site Pirata One yedek fontuyla çalışmaya devam eder.
     Bu ZIP'i başkalarıyla paylaşmayın. Fontta olmayan harflerde (ör. Ğ ğ İ Ş ş)
     Pirata One kullanılır.
   - Pirata One (başlıklar için yedek), SIL Open Font License 1.1, lisans: OFL-PirataOne.txt
   - JetBrains Mono (ASCII ve küçük yazılar), SIL Open Font License 1.1,
     lisans: OFL-JetBrainsMono.txt

4) GODADDY'YE YÜKLEME
   - ÖNCE: Web kullanım izni olmadan demo fontu yüklemeyin. İzniniz yoksa
     assets/fonts/cru-jones.ttf dosyasını silip öyle yükleyin (ZIP'i olduğu gibi
     yükleyip açarsanız font da yayımlanır).
   - GoDaddy hesabınızda hosting panelini (cPanel) açın, "Dosya Yöneticisi"ne girin.
   - "public_html" klasörünü açın.
   - hellstars-cru-jones-discord-rozetleri.zip dosyasını buraya yükleyin, üzerine sağ tıklayıp "Extract" deyin.
   - index.html doğrudan public_html içinde olmalı (ayrı bir alt klasörde değil):

       public_html/index.html
       public_html/style.css
       public_html/app.js
       public_html/ascii.js
       public_html/assets/fonts/
       public_html/assets/favicon.png
       public_html/assets/music.mp3   (sizin eklediğiniz)

   - public_html içinde eski bir index.html veya index.php varsa önce yedekleyin.
   - music.mp3 dosyasını "assets" klasörünün içine yükleyin.
   - Değişiklik görünmezse tarayıcıda Ctrl+F5 ile sayfayı yenileyin.
