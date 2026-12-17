# ColorMatch

ColorMatch, fotoğraftan renk seçmek ve renkleri analiz etmek için geliştirilen bir görüntü işleme ödevidir. Renk seçimini tarayıcı, baskın renkleri ve renk farkını Flask üzerinden Python hesaplar.

## Windows'ta çalıştırma

`templates/index.html` dosyasını doğrudan açarak RGB ve HEX renk seçimini deneyebilirsin. Analiz, RAL eşleştirme ve karşılaştırma için Flask ile çalıştır.

Flask üzerinden çalıştırmak için Python 3.10 veya üstü gerekir. Proje klasöründe PowerShell açıp şu komutları çalıştır:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m flask --app app run
```

[Uygulamayı aç](http://127.0.0.1:5000), bir fotoğraf seç ve fotoğrafta rengine bakmak istediğin noktaya tıkla. Klavyeyle fotoğrafa `Tab` tuşuyla odaklanıp yön tuşlarıyla renk seçebilirsin.

## Renk analizi

- **Renkleri analiz et** düğmesi, fotoğrafın tarayıcıda örneklenen piksellerini Flask'a gönderir. OpenCV K-Means ile en fazla beş baskın renk bulur. NumPy renklerin paylarını ve 256 seviyeli RGB histogramını hesaplar. Tamamen saydam pikseller hesabın dışında kalır.
- İlk fotoğrafta bir renk seçtiğinde, CIELAB uzayındaki Öklid uzaklığına (ΔE 76) göre en yakın beş RAL Classic rengi görünür. [RAL Classic verisi](https://github.com/ieskudero/ral-colors/blob/55e9cfc3d0b333af74c56acad6bd1aeee840d83a/RAL/classic.js) yaklaşık sRGB değerleri içerir. [Veri lisansı](data/RAL-LICENSE.txt)
- İkinci bir fotoğraf açıp her iki fotoğrafta birer nokta seçerek iki rengi karşılaştır. ΔE 76 değeri küçüldükçe renkler birbirine yaklaşır.

## Üç commitlik proje planı

1. Flask arayüzü, fotoğraf açma ve noktadan RGB/HEX seçimi.
2. OpenCV ve NumPy ile K-Means baskın renk analizi ve renk histogramı. CIELAB ve Delta E ile en yakın beş RAL rengi ve iki fotoğraftan renk karşılaştırması.
3. Kullanıcının işaretlediği duvar bölgesini maskeleyerek sanal boyama, HSV ile uyumlu renk önerileri ve boya miktarı hesabı. Kullanım örnekleri ve son kontroller.
