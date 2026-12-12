# Booklet Lab server image. Build context = the bundle made by deploy/deploy.sh (app + fonts + filling guide).
FROM python:3.12-slim

# Chromium typesets the PDFs; poppler (pdftotext) reads Etimad's BoQ PDF; the Arabic fonts come from the bundle
RUN apt-get update && apt-get install -y --no-install-recommends chromium fontconfig poppler-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN pip install --no-cache-dir "anthropic>=2.9" "openai>=1.60" "openpyxl>=3.1" "markdown>=3.6"
COPY assets/fonts /usr/share/fonts/truetype/booklet-lab
RUN fc-cache -f
COPY assets /app/assets
COPY booklet_lab /app/booklet_lab

RUN useradd --create-home --uid 10001 lab && mkdir -p /data && chown lab:lab /data
USER lab
ENV BOOKLET_LAB_HOST=0.0.0.0 BOOKLET_LAB_DATA=/data BOOKLET_LAB_FONTS=/app/assets/fonts \
    BOOKLET_LAB_GUIDE=/app/assets/smart-fill-field-guide.ts BOOKLET_LAB_EXTENSION=/app/assets/extension/etimad-collector.zip BOOKLET_LAB_CHROME_NO_SANDBOX=1 PYTHONUNBUFFERED=1
EXPOSE 8765
CMD ["python", "-m", "booklet_lab", "serve"]
