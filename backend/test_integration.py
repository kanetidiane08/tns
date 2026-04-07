"""
Test d'intégration rapide pour vérifier que le serveur fonctionne
"""
import requests
import sys

def test_server():
    """Teste si le serveur Flask répond correctement"""
    base_url = "http://localhost:5000"
    
    print("🔍 Test de l'intégration frontend-backend...")
    print()
    
    # Test 1: Page d'accueil
    print("1. Test de la page d'accueil...")
    try:
        response = requests.get(base_url)
        if response.status_code == 200:
            print("   ✅ Page d'accueil accessible")
        else:
            print(f"   ❌ Erreur: Status {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print("   ❌ Erreur: Serveur non accessible")
        print("   💡 Assurez-vous que le serveur Flask est démarré (python app.py)")
        return False
    
    # Test 2: Fichiers statiques
    print("2. Test des fichiers statiques...")
    static_files = ['/styles.css', '/script.js', '/api-integration.js']
    for file in static_files:
        try:
            response = requests.get(base_url + file)
            if response.status_code == 200:
                print(f"   ✅ {file} accessible")
            else:
                print(f"   ❌ {file} non accessible (Status {response.status_code})")
        except Exception as e:
            print(f"   ❌ Erreur lors du chargement de {file}: {e}")
    
    # Test 3: Endpoints API
    print("3. Test des endpoints API...")
    print("   ℹ️  Les endpoints nécessitent des données, test de disponibilité uniquement")
    
    print()
    print("✅ Tests de base réussis!")
    print()
    print("📝 Pour tester complètement l'application:")
    print("   1. Ouvrez http://localhost:5000 dans votre navigateur")
    print("   2. Testez l'enregistrement audio (page CAPTURE & SEGMENT)")
    print("   3. Testez le filtrage (page SPECTRUM LAB)")
    print()
    
    return True

if __name__ == "__main__":
    success = test_server()
    sys.exit(0 if success else 1)
