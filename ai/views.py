from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from django.conf import settings

from google import genai

from .nlp_processor import process_resume
from .resume_parser import extract_text_from_pdf
from .ats_score import calculate_ats_score


# -------------------------------
# Resume Analyzer
# -------------------------------

@api_view(["POST"])
def analyze_resume(request):

    if "resume" not in request.FILES:
        return Response(
            {"error": "Resume file is required"},
            status=400
        )

    resume = request.FILES["resume"]

    text = extract_text_from_pdf(resume)

    nlp_result = process_resume(text)

    ats_score = calculate_ats_score(
        text,
        nlp_result["skills"]
    )

    return Response({
        "message": "Resume analyzed successfully",
        "text": text,
        "nlp": nlp_result,
        "ats_score": ats_score
    })


# -------------------------------
# AI Mock Interview Evaluation
# -------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def evaluate_answer(request):

    question = request.data.get("question")
    answer = request.data.get("answer")

    if not question or not answer:
        return Response(
            {"error": "Question and answer are required"},
            status=400
        )

    try:

        client = genai.Client(
            api_key=settings.GEMINI_API_KEY
        )

        prompt = f"""
You are a professional interview evaluator.

Interview Question:
{question}

Student Answer:
{answer}

Evaluate the answer carefully according to its actual quality.

Give marks using this scoring system:

1. Correctness: 40 marks
2. Relevance to question: 25 marks
3. Completeness: 15 marks
4. Clarity and communication: 10 marks
5. Examples and explanation: 10 marks

IMPORTANT RULES:
- Calculate the total score out of 100.
- Give marks according to the actual answer.
- Do not give a fixed or default score.
- Do not repeat the same score for different answers.
- A very short or incomplete answer should get fewer marks.
- A correct and detailed answer should get higher marks.
- Evaluate each answer independently.
- Be fair and do not give unnecessary marks.

Provide feedback in simple English:

1. Score out of 100
2. Answer relevance
3. Strengths
4. Weaknesses
5. Suggestions for improvement
6. A better sample answer
"""
        

        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt
        )

        return Response({
            "feedback": response.text
        })

    except Exception as e:

        return Response({
            "error": str(e)
        }, status=500)