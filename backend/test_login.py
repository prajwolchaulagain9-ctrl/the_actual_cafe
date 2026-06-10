import urllib.request
import json

def test_login():
    url = "http://localhost:8000/api/v1/auth/login"
    payload = json.dumps({"email": "admin@swad-sync.com", "password": "admin123"}).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as response:
            print(f"Status: {response.status}")
            headers = response.info()
            cookies = headers.get_all("Set-Cookie")
            if cookies:
                print("Cookies set:")
                for cookie in cookies:
                    print(f" - {cookie}")
            else:
                print("No cookies set!")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_login()
