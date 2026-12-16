# ColorMatch

ColorMatch, bir fotoğraftan renk seçmek için geliştirilen bir görüntü işleme ödevidir. İlk sürümde bir fotoğraf açabilir, fotoğrafta bir noktayı seçebilir ve rengin RGB ve HEX kodlarını görebilirsin. Fotoğraf tarayıcıda işlenir.

## Windows'ta çalıştırma

İlk sürümün renk seçme özelliğini hızlıca denemek için `templates/index.html` dosyasını tarayıcıda açabilirsin.

Flask üzerinden çalıştırmak için Python 3.10 veya üstü gerekir. Proje klasöründe PowerShell açıp şu komutları çalıştır:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m flask --app app run
```

[Uygulamayı aç](http://127.0.0.1:5000), bir fotoğraf seç ve fotoğrafta rengine bakmak istediğin noktaya tıkla. Klavyeyle fotoğrafa `Tab` tuşuyla odaklanıp yön tuşlarıyla renk seçebilirsin.

## Üç commitlik proje planı

1. Flask arayüzü, fotoğraf açma ve noktadan RGB/HEX seçimi.
2. OpenCV ve NumPy ile K-Means baskın renk analizi ve renk histogramı. CIELAB ve Delta E ile en yakın beş RAL rengi ve iki fotoğraftan renk karşılaştırması.
3. Kullanıcının işaretlediği duvar bölgesini maskeleyerek sanal boyama, HSV ile uyumlu renk önerileri ve boya miktarı hesabı. Kullanım örnekleri ve son kontroller.
