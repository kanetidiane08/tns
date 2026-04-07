# 🚀 Guide de déploiement — Signal Processor

## Options de déploiement

1. [Développement local](#développement-local)
2. [Serveur de production](#serveur-de-production)
3. [Docker](#docker)
4. [Cloud (Heroku, AWS, etc.)](#cloud)

---

## Développement local

### Configuration actuelle
L'application est configurée pour le développement local :
- Host : `localhost`
- Port : `5000`
- Debug : `True`

### Démarrage
```bash
cd backend
python app.py
```

---

## Serveur de production

### 1. Prérequis
- Python 3.8+
- ffmpeg installé
- Serveur web (Nginx ou Apache)
- WSGI server (Gunicorn ou uWSGI)

### 2. Installation

```bash
# Cloner le projet
git clone <repo-url>
cd signal-processor

# Créer l'environnement virtuel
cd backend
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
venv\Scripts\activate     # Windows

# Installer les dépendances
pip install -r requirements.txt
pip install gunicorn  # Pour production
```

### 3. Configuration pour production

Créer `backend/wsgi.py` :
```python
from app import app

if __name__ == "__main__":
    app.run()
```

Modifier `backend/app.py` :
```python
# Remplacer la dernière ligne
if __name__ == '__main__':
    # Mode production
    app.run(host='0.0.0.0', port=5000, debug=False)
```

Modifier `frontend/api-integration.js` :
```javascript
// Remplacer
const API_BASE = 'http://localhost:5000';
// Par
const API_BASE = 'https://votre-domaine.com';
```

### 4. Lancer avec Gunicorn

```bash
cd backend
gunicorn --bind 0.0.0.0:5000 --workers 4 wsgi:app
```

### 5. Configuration Nginx

Créer `/etc/nginx/sites-available/signal-processor` :
```nginx
server {
    listen 80;
    server_name votre-domaine.com;

    # Frontend
    location / {
        root /path/to/signal-processor/frontend;
        try_files $uri $uri/ /index.html;
    }

    # API Backend
    location /api/ {
        proxy_pass http://127.0.0.1:5000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Fichiers statiques
    location /download/ {
        proxy_pass http://127.0.0.1:5000/download/;
    }

    # Augmenter la taille max des uploads
    client_max_body_size 100M;
}
```

Activer le site :
```bash
sudo ln -s /etc/nginx/sites-available/signal-processor /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 6. Service systemd

Créer `/etc/systemd/system/signal-processor.service` :
```ini
[Unit]
Description=Signal Processor Flask App
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/path/to/signal-processor/backend
Environment="PATH=/path/to/signal-processor/backend/venv/bin"
ExecStart=/path/to/signal-processor/backend/venv/bin/gunicorn --bind 127.0.0.1:5000 --workers 4 wsgi:app

[Install]
WantedBy=multi-user.target
```

Activer et démarrer :
```bash
sudo systemctl daemon-reload
sudo systemctl enable signal-processor
sudo systemctl start signal-processor
sudo systemctl status signal-processor
```

### 7. HTTPS avec Let's Encrypt

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d votre-domaine.com
```

---

## Docker

### 1. Créer Dockerfile

`backend/Dockerfile` :
```dockerfile
FROM python:3.11-slim

# Installer ffmpeg
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

# Créer le répertoire de travail
WORKDIR /app

# Copier les dépendances
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install gunicorn

# Copier le code
COPY . .

# Créer les dossiers nécessaires
RUN mkdir -p database segments

# Exposer le port
EXPOSE 5000

# Lancer l'application
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "wsgi:app"]
```

### 2. Créer docker-compose.yml

`docker-compose.yml` :
```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    volumes:
      - ./backend/database:/app/database
      - ./backend/segments:/app/segments
    environment:
      - FLASK_ENV=production
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./frontend:/usr/share/nginx/html
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      - backend
    restart: unless-stopped
```

### 3. Configuration Nginx pour Docker

`nginx.conf` :
```nginx
events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    server {
        listen 80;
        server_name localhost;

        location / {
            root /usr/share/nginx/html;
            try_files $uri $uri/ /index.html;
        }

        location /api/ {
            proxy_pass http://backend:5000/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }

        location /download/ {
            proxy_pass http://backend:5000/download/;
        }

        client_max_body_size 100M;
    }
}
```

### 4. Lancer avec Docker

```bash
# Build et démarrer
docker-compose up -d

# Voir les logs
docker-compose logs -f

# Arrêter
docker-compose down
```

---

## Cloud

### Heroku

1. **Créer Procfile**
   ```
   web: cd backend && gunicorn wsgi:app
   ```

2. **Créer runtime.txt**
   ```
   python-3.11.0
   ```

3. **Déployer**
   ```bash
   heroku create signal-processor
   heroku buildpacks:add --index 1 https://github.com/jonathanong/heroku-buildpack-ffmpeg-latest.git
   heroku buildpacks:add --index 2 heroku/python
   git push heroku main
   ```

### AWS EC2

1. **Lancer une instance EC2** (Ubuntu 22.04)

2. **Installer les dépendances**
   ```bash
   sudo apt update
   sudo apt install python3-pip python3-venv nginx ffmpeg
   ```

3. **Suivre les étapes "Serveur de production"** ci-dessus

4. **Configurer le Security Group**
   - Ouvrir le port 80 (HTTP)
   - Ouvrir le port 443 (HTTPS)

### Google Cloud Run

1. **Créer Dockerfile** (voir section Docker)

2. **Déployer**
   ```bash
   gcloud builds submit --tag gcr.io/PROJECT_ID/signal-processor
   gcloud run deploy signal-processor --image gcr.io/PROJECT_ID/signal-processor --platform managed
   ```

---

## Variables d'environnement

Créer `.env` :
```bash
FLASK_ENV=production
SECRET_KEY=votre-clé-secrète-très-longue
DATABASE_PATH=/app/database
SEGMENTS_PATH=/app/segments
MAX_UPLOAD_SIZE=104857600  # 100 MB
```

Charger dans `app.py` :
```python
from dotenv import load_dotenv
import os

load_dotenv()

app.config['SECRET_KEY'] = os.getenv('SECRET_KEY')
app.config['MAX_CONTENT_LENGTH'] = int(os.getenv('MAX_UPLOAD_SIZE', 104857600))
```

---

## Sécurité

### 1. HTTPS obligatoire
```python
# Dans app.py
from flask_talisman import Talisman

Talisman(app, force_https=True)
```

### 2. Rate limiting
```python
from flask_limiter import Limiter

limiter = Limiter(
    app,
    key_func=lambda: request.remote_addr,
    default_limits=["200 per day", "50 per hour"]
)

@app.route('/save_audio', methods=['POST'])
@limiter.limit("10 per minute")
def save_audio():
    # ...
```

### 3. Validation des uploads
```python
ALLOWED_EXTENSIONS = {'wav', 'mp3', 'ogg', 'flac'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS
```

### 4. Sanitization
```python
from werkzeug.utils import secure_filename

filename = secure_filename(file.filename)
```

---

## Monitoring

### 1. Logs

```python
import logging

logging.basicConfig(
    filename='app.log',
    level=logging.INFO,
    format='%(asctime)s %(levelname)s: %(message)s'
)

@app.route('/save_audio', methods=['POST'])
def save_audio():
    logging.info(f'Enregistrement reçu: {request.form.get("fs")} Hz')
    # ...
```

### 2. Métriques

```python
from prometheus_flask_exporter import PrometheusMetrics

metrics = PrometheusMetrics(app)
```

### 3. Health check

```python
@app.route('/health')
def health():
    return jsonify({'status': 'ok'}), 200
```

---

## Performance

### 1. Cache

```python
from flask_caching import Cache

cache = Cache(app, config={'CACHE_TYPE': 'simple'})

@app.route('/analyser_fft', methods=['POST'])
@cache.cached(timeout=300)
def analyser_fft():
    # ...
```

### 2. Compression

```python
from flask_compress import Compress

Compress(app)
```

### 3. CDN pour les assets

Utiliser un CDN pour servir les fichiers statiques (CSS, JS).

---

## Backup

### 1. Sauvegarder les enregistrements

```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
tar -czf backup_$DATE.tar.gz backend/database backend/segments
```

### 2. Cron job

```bash
# Ajouter au crontab
0 2 * * * /path/to/backup.sh
```

---

## Checklist de déploiement

- [ ] Python 3.8+ installé
- [ ] ffmpeg installé et dans le PATH
- [ ] Dépendances installées (requirements.txt)
- [ ] Variables d'environnement configurées
- [ ] Debug mode désactivé (debug=False)
- [ ] HTTPS configuré
- [ ] Firewall configuré
- [ ] Nginx/Apache configuré
- [ ] Service systemd créé
- [ ] Logs configurés
- [ ] Monitoring en place
- [ ] Backup automatique configuré
- [ ] Tests de charge effectués
- [ ] Documentation à jour

---

## Support

Pour toute question sur le déploiement :
- Consulter [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- Vérifier les logs du serveur
- Contacter l'équipe ESP/UCAD

---

**Dernière mise à jour :** 7 avril 2026
