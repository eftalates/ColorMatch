# ColorMatch

ColorMatch, fotoğraftan renk seçmek, renkleri analiz etmek ve bir oda fotoğrafında sanal duvar boyamak için geliştirilen bir görüntü işleme ödevidir. Renk seçimini tarayıcı yapar. Baskın renkleri, renk farkını, duvar maskesini, renk önerilerini ve boya miktarını Flask üzerinden Python hesaplar.

## Windows'ta çalıştırma

`templates/index.html` dosyasını doğrudan açarak RGB ve HEX renk seçimini deneyebilirsin. Diğer özellikler için Flask ile çalıştır.

Flask üzerinden çalıştırmak için Python 3.10 veya üstü gerekir. Proje klasöründe PowerShell açıp şu komutları çalıştır:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m flask --app app run
```

[Uygulamayı aç](http://127.0.0.1:5000), bir fotoğraf seç ve fotoğrafta rengine bakmak istediğin noktaya tıkla. Klavyeyle fotoğrafa `Tab` tuşuyla odaklanıp yön tuşlarıyla renk seçebilirsin.

Kendi fotoğrafın yoksa **Örnek odayı dene** düğmesiyle hazır oda görselini açabilirsin. Bu görsel proje için yapay zekâ ile üretildi ve yerel olarak saklanıyor.

## Renk analizi

- **Renkleri analiz et** düğmesi, fotoğrafın tarayıcıda örneklenen piksellerini Flask'a gönderir. OpenCV K-Means ile en fazla beş baskın renk bulur. NumPy renklerin paylarını ve 256 seviyeli RGB histogramını hesaplar. Tamamen saydam pikseller hesabın dışında kalır.
- İlk fotoğrafta bir renk seçtiğinde, CIELAB uzayındaki Öklid uzaklığına (ΔE 76) göre en yakın beş RAL Classic rengi görünür. [RAL Classic verisi](https://github.com/ieskudero/ral-colors/blob/55e9cfc3d0b333af74c56acad6bd1aeee840d83a/RAL/classic.js) yaklaşık sRGB değerleri içerir. [Veri lisansı](data/RAL-LICENSE.txt)
- İkinci bir fotoğraf açıp her iki fotoğrafta birer nokta seçerek iki rengi karşılaştır. RGB değerleri birebir eşleştiğinde "Aynı renk" sonucu görünür. Farklı renklerde ΔE 76 değerine göre uygulama 2'nin altında çok yakın, 5'in altında yakın, diğer durumlarda renk farkı yorumunu gösterir. Bu aralıklar yaklaşık görsel yorum için kullanılır. **Boyada dene** düğmesi bir rengi sanal duvar boyamaya aktarır.

## Sanal duvar boyama

1. Oda fotoğrafını yükle veya **İlk fotoğrafı kullan** düğmesine bas.
2. **Tüm duvarı seç** düğmesi, PP-MobileSeg-Base modelini Python ve ONNX Runtime üzerinden yerelde çalıştırıp duvar piksellerini tespit eder. OpenCV GrabCut seçim kenarlarını iyileştirir. Sarı maske, boyanacak alanı gösterir. **Alan ekle** ve **Alan çıkar** fırçalarıyla ince nesne kenarlarını düzeltebilirsin. İstersen **Elle seç** ile duvarın köşelerini sırayla tıklayarak en az üç noktalı bir çokgen oluştur. Klavye ile yön tuşları imleci hareket ettirir ve Enter nokta ekler veya fırçayı uygular.
3. Boya rengini seç veya baskın renk, RAL ve HSV önerilerinden birini boya bölümüne aktar. **Boyayı uygula** düğmesine bas ve sonucu PNG olarak indir.
4. Elle seçimde OpenCV `fillPoly`, otomatik seçimde nesne sınıflandırması ile bir maske oluşturulur. Seçilen pikseller CIELAB uzayında yeniden renklendirilir. Duvarın parlaklık farkları korunur, maske dışındaki pikseller ve alfa kanalı aynen kalır. Önizlemede fotoğrafın uzun kenarı en fazla 1000 pikseldir. Otomatik seçim fotoğrafın içeriğine göre hata yapabilir; maske fırçasıyla düzeltilebilir.
5. HSV renk uzayında tamamlayıcı ve komşu tonlar ya da nötr renk önerileri oluşturulur. Önerilerden biriyle başka bir duvar rengi deneyebilirsin.
6. Boya miktarını hesaplamak için net duvar alanını, kat sayısını ve boya ambalajındaki m²/L verimini gir. Formül `alan × kat sayısı / verim` şeklindedir. Örneğin 20 m², 2 kat, 10 m²/L için 4 litre gerekir.

### Kullanım örneği

Bir oda fotoğrafını yükle, duvarın dört köşesini işaretle ve uygun bir RAL ya da HSV rengi seç. Boyayı uyguladığında orijinal fotoğraf ile boyalı önizlemeyi yan yana görebilirsin. Net alanı girerek yaklaşık boya ihtiyacını da hesaplayabilirsin. Fotoğrafın ışığı ve ekran ayarları boya önizlemesini etkiler.

Otomatik duvar seçimi [PaddleSeg PP-MobileSeg-Base modelinin ONNX sürümünü](https://huggingface.co/srom5/pp-mobileseg-base-ade20k-onnx) kullanır. Model dosyası projedeki `models/` klasöründe bulunur. Modelin lisansı ve kaynak bilgileri aynı klasördedir. Fotoğraflar yerel Flask sunucusunda işlenir; üçüncü taraf bir servise gönderilmez.

## Üç commitlik proje planı

1. Flask arayüzü, fotoğraf açma ve noktadan RGB/HEX seçimi.
2. OpenCV ve NumPy ile K-Means baskın renk analizi ve renk histogramı. CIELAB ve Delta E ile en yakın beş RAL rengi ve iki fotoğraftan renk karşılaştırması.
3. Kullanıcının işaretlediği duvar bölgesini maskeleyerek sanal boyama, HSV ile uyumlu renk önerileri ve boya miktarı hesabı. Kullanım örnekleri ve son kontroller.
