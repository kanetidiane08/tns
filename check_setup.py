#!/usr/bin/env python3
"""
Script de vérification de l'installation
Vérifie que toutes les dépendances sont installées correctement
"""

import sys
import subprocess

def check_python_version():
    """Vérifie la version de Python"""
    print("🐍 Vérification de Python...")
    version = sys.version_info
    if version.major >= 3 and version.minor >= 8:
        print(f"   ✅ Python {version.major}.{version.minor}.{version.micro}")
        return True
    else:
        print(f"   ❌ Python {version.major}.{version.minor} (requis: 3.8+)")
        return False

def check_module(module_name, import_name=None):
    """Vérifie si un module Python est installé"""
    if import_name is None:
        import_name = module_name
    
    try:
        __import__(import_name)
        print(f"   ✅ {module_name}")
        return True
    except ImportError:
        print(f"   ❌ {module_name} (manquant)")
        return False

def check_ffmpeg():
    """Vérifie si ffmpeg est installé"""
    print("\n🎬 Vérification de ffmpeg...")
    try:
        result = subprocess.run(['ffmpeg', '-version'], 
                              capture_output=True, 
                              text=True, 
                              timeout=5)
        if result.returncode == 0:
            version_line = result.stdout.split('\n')[0]
            print(f"   ✅ {version_line}")
            return True
        else:
            print("   ❌ ffmpeg non fonctionnel")
            return False
    except FileNotFoundError:
        print("   ❌ ffmpeg non trouvé dans le PATH")
        print("   💡 Télécharger depuis: https://ffmpeg.org/download.html")
        return False
    except Exception as e:
        print(f"   ❌ Erreur lors de la vérification: {e}")
        return False

def check_directories():
    """Vérifie que les dossiers nécessaires existent"""
    print("\n📁 Vérification des dossiers...")
    import os
    
    dirs = [
        'backend',
        'backend/database',
        'backend/segments',
        'frontend'
    ]
    
    all_ok = True
    for dir_path in dirs:
        if os.path.isdir(dir_path):
            print(f"   ✅ {dir_path}")
        else:
            print(f"   ❌ {dir_path} (manquant)")
            all_ok = False
    
    return all_ok

def main():
    """Fonction principale"""
    print("=" * 60)
    print("  🔍 Vérification de l'installation")
    print("  Signal Processor — TNS ESP/UCAD")
    print("=" * 60)
    print()
    
    checks = []
    
    # Vérifier Python
    checks.append(check_python_version())
    
    # Vérifier les modules Python
    print("\n📦 Vérification des modules Python...")
    modules = [
        ('flask', 'flask'),
        ('flask-cors', 'flask_cors'),
        ('numpy', 'numpy'),
        ('scipy', 'scipy'),
        ('librosa', 'librosa'),
        ('matplotlib', 'matplotlib'),
        ('pydub', 'pydub'),
    ]
    
    for module_name, import_name in modules:
        checks.append(check_module(module_name, import_name))
    
    # Vérifier ffmpeg
    checks.append(check_ffmpeg())
    
    # Vérifier les dossiers
    checks.append(check_directories())
    
    # Résumé
    print("\n" + "=" * 60)
    if all(checks):
        print("✅ Toutes les vérifications sont passées!")
        print("\n🚀 Vous pouvez démarrer l'application:")
        print("   - Windows: Double-cliquez sur start_app.bat")
        print("   - Ou: cd backend && python app.py")
        print("\n🌐 Puis ouvrez: http://localhost:5000")
    else:
        print("❌ Certaines vérifications ont échoué")
        print("\n💡 Pour installer les dépendances manquantes:")
        print("   cd backend")
        print("   pip install -r requirements.txt")
    print("=" * 60)
    
    return 0 if all(checks) else 1

if __name__ == "__main__":
    sys.exit(main())
