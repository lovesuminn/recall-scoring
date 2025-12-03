from flask import Flask, request, jsonify
from flask_cors import CORS
from konlpy.tag import Okt

app = Flask(__name__)
CORS(app)  # 개발 단계에서 CORS 허용

okt = Okt()


@app.route("/api/extract_keywords", methods=["POST"])
def extract_keywords():
    data = request.get_json() or {}
    text = data.get("text", "")

    if not text.strip():
        return jsonify({"keywords": []})

    # 1) KoNLPy로 명사 추출
    nouns = okt.nouns(text)

    # 2) 한 글자 제거 + 불용어 제거
    stopwords = {
        "것", "수", "등", "때", "중", "대한", "통해",
        "위해", "정도", "부분", "경우", "이후", "이전"
    }
    nouns = [n for n in nouns if len(n) > 1 and n not in stopwords]

    # 3) 등장 순서 유지하면서 중복 제거
    seen = set()
    unique_nouns = []
    for n in nouns:
        if n not in seen:
            seen.add(n)
            unique_nouns.append(n)

    return jsonify({"keywords": unique_nouns})


if __name__ == "__main__":
    # Codespaces / 로컬 모두에서 접속 가능하게
    app.run(host="0.0.0.0", port=5001, debug=True)
