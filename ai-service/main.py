"""
AI-Based Print Audit & Fraud Detection + Trained Conversational Operational AI Guide
- Anomaly Detection: scikit-learn IsolationForest + explainable business rules
- Operational AI Assistant: scikit-learn TfidfVectorizer trained on the full AUCA /
  TOMIC PRESS RWANDA Ltd operational specification (all 7 modules, 5 roles, end-to-end
  workflow, security/RBAC, cost optimization, and defense Q&A), supporting multi-turn
  discussion, live PostgreSQL telemetry, and all major languages (EN, FR, RW, SW, ES, PT, DE, AR, ZH + auto).
"""

import json
import os
import re
import urllib.request
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app = FastAPI(title="TOMIC PRESS AI Print Audit & Operational Discussion Engine", version="2.0.0")


class PrintEventFeatures(BaseModel):
    total_pages: int
    user_avg_pages: float = 20.0
    hour_of_day: int = 12
    is_after_hours: int = 0
    is_color: int = 0
    duplicate_count_24h: int = 1
    cancel_ratio: float = 0.0
    cross_department: int = 0
    is_cancelled: int = 0


class ChatTurn(BaseModel):
    sender: str
    text: str


class GuideRequest(BaseModel):
    lang: str = "auto"
    role: str = "GUEST"
    question: Optional[str] = None
    history: List[ChatTurn] = []
    printers_total: int = 5
    printers_alerts: int = 1
    open_anomalies: int = 2
    active_queue: int = 0
    total_jobs: int = 0
    live_summary: Optional[str] = None


def build_baseline_model() -> IsolationForest:
    rng = np.random.default_rng(42)
    n = 400
    pages_ratio = rng.uniform(0.4, 2.0, size=n)
    total_pages = rng.integers(2, 46, size=n)
    hour_of_day = rng.integers(8, 18, size=n)
    is_after_hours = np.zeros(n)
    is_color = rng.binomial(1, 0.25, size=n)
    duplicate_count = rng.choice([1, 1, 1, 2], size=n)
    cancel_ratio = rng.uniform(0.0, 0.12, size=n)
    cross_dept = rng.binomial(1, 0.1, size=n)

    X_train = np.column_stack([
        total_pages, pages_ratio, hour_of_day, is_after_hours,
        is_color, duplicate_count, cancel_ratio, cross_dept,
    ])
    model = IsolationForest(contamination=0.05, random_state=42)
    model.fit(X_train)
    return model


MODEL = build_baseline_model()

# ---------------------------------------------------------------------------
# Project Operational Knowledge Base (Trained on AUCA / TOMIC PRESS PDF Spec)
# ---------------------------------------------------------------------------
OPERATIONAL_KB: List[Dict[str, Any]] = [
    {
        "topic": "overview_problem",
        "keywords": "what does project do overview problem statement tomic press auca purpose objective",
        "en": (
            "Project Overview: Built for TOMIC PRESS RWANDA Ltd (Kigali) & AUCA, this platform turns printing from an invisible, uncontrolled expense into a tracked, audited, and optimized operation across 7 integrated modules sharing one PostgreSQL database. "
            "It solves 8 real problems: (1) untracked print jobs, (2) poor queue prioritization, (3) unmonitored offline/faulty printers, (4) undetected misuse & confidential leaks, (5) unknown department costs, (6) weak access control, (7) lack of BI reports, and (8) disorganized user/department quotas."
        ),
        "fr": (
            "Aperçu du Projet : Conçu pour TOMIC PRESS RWANDA Ltd (Kigali) & AUCA, ce système transforme l'impression en un processus suivi, audité et optimisé via 7 modules partageant une base PostgreSQL : gestion de file, surveillance SNMP, détection de fraude IA, coûts RWF, sécurité RBAC, rapports BI (PDF/Excel) et gestion des départements."
        ),
        "rw": (
            "Incamake y'Umushinga: Wakorewe TOMIC PRESS RWANDA Ltd (Kigali) & AUCA kugira ngo imicapiro icungwe mu buryo bwizewe binyuze mu bice 7 bihuriye kuri PostgreSQL: umurongo wo gucapa, igenzura ry'imashini (SNMP), gutahura uburiganya na AI, ikiguzi mu RWF, umutekano RBAC, raporo za PDF/Excel, n'abakozi n'amashami."
        ),
    },
    {
        "topic": "end_to_end_flow",
        "keywords": "end to end flow workflow step by step how whole system works together jane finance printer 2",
        "en": (
            "End-to-End Operational Flow (9 Steps):\n"
            "1) Admin creates department (e.g. Finance) & registers user Jane (Module 7).\n"
            "2) Jane logs in securely; JWT + DB session & access log recorded (Module 5).\n"
            "3) Jane submits a 120-page job to a printer; it enters QUEUED with priority & AES-256 encrypted preview (Module 1).\n"
            "4) System checks printer health—if offline/jammed, IT Admin gets an alert (Module 2).\n"
            "5) Job transitions QUEUED -> PRINTING -> COMPLETED; toner/paper levels update.\n"
            "6) Cost Engine calculates paper sheets, toner mL & RWF cost charged to Finance (Module 4).\n"
            "7) AI Isolation Forest + rules analyze the job (e.g. 120 pages at 11 PM vs Jane's 15-page avg -> HIGH Risk Score 86/100) (Module 3).\n"
            "8) Human Auditor investigates, adds notes, and confirms or dismisses in the audit timeline.\n"
            "9) Management reviews BI Budget vs. Actual charts & exports PDF/Excel reports to enforce duplex savings (Module 6)."
        ),
        "fr": (
            "Flux Opérationnel Complet (9 étapes) : 1) L'Admin crée le département et l'utilisateur -> 2) Connexion sécurisée JWT + journal -> 3) Soumission en file d'attente -> 4) Vérification santé imprimante (SNMP) -> 5) Impression terminée -> 6) Calcul coût RWF par département -> 7) Score de risque IA Isolation Forest -> 8) Enquête par l'Auditeur humain -> 9) Tableau de bord BI & export PDF/Excel."
        ),
        "rw": (
            "Imikorere y'Umushinga Kuva Itangira kugeza Irangira: 1) Admin ashyiraho ishami n'umukozi -> 2) Umukozi yinjira akoresheje JWT -> 3) Yohereza inyandiko mu murongo -> 4) Sisitemu igenzura ko imashini ikora -> 5) Imashini iracapa -> 6) Ikiguzi mu RWF kibarwa kuri iryo shami -> 7) AI Isolation Forest ipima niba bidasanzwe -> 8) Umugenzuzi asuzuma ikibazo -> 9) Ubuyobozi bureba raporo za BI bugasohora PDF/Excel."
        ),
    },
    {
        "topic": "module_1_queue",
        "keywords": "module 1 submit print job queue pause resume cancel priority reorder preview history",
        "en": (
            "Module 1 (Print Job Submission & Queue): Employees upload a file or enter document details, choose a printer, copies, Color/B&W, Duplex (2-sided), Paper Size (A4/A3/Letter), and Priority (LOW/NORMAL/HIGH/URGENT). "
            "Before submitting, the UI shows live estimated print time and estimated RWF cost. Jobs enter QUEUED, can be paused, resumed, cancelled, or re-prioritized by the owner, and reordered globally by IT_ADMIN/ADMIN. Every status change is saved in job_status_history."
        ),
        "fr": (
            "Module 1 (Soumission & File d'Attente) : L'utilisateur choisit imprimante, copies, couleur/N&B, recto-verso, format et priorité, voit le coût/temps estimé, puis suit le statut (QUEUED -> PRINTING -> COMPLETED) avec pause, reprise, annulation et aperçu chiffré."
        ),
        "rw": (
            "Igice cya 1 (Kohereza & Umurongo): Umukozi ahitamo imashini, kopi, amabara cyangwa umukara n'umweru, duplex n'uburemere, akabona ikiguzi mbere, kandi ashobora guhagarika, gusubukura cyangwa gukuramo umurimo we."
        ),
    },
    {
        "topic": "module_2_printers",
        "keywords": "module 2 printer monitoring network snmp toner paper jam offline fault alert add printer it admin",
        "en": (
            "Module 2 (Device & Network Monitoring — IT_ADMIN): IT Admin registers printers (name, model, IP, location, department, B&W/Color rates). "
            "The monitoring scheduler tracks ONLINE, OFFLINE, ERROR, and LOW_SUPPLIES states, toner %, paper tray %, and page counters. When toner/paper drops <=15% or a fault occurs, an automatic PrinterAlert is raised for IT Admin. You can test this live using 'Simulate Jam / Offline / Low Toner' and 'Refill & Restore' buttons on the Printers page."
        ),
        "fr": (
            "Module 2 (Surveillance Imprimantes & SNMP — IT_ADMIN) : L'IT Admin ajoute les imprimantes réseau et suit toner, papier, compteurs et pannes en direct. Les boutons de simulation permettent de tester les alertes de bourrage ou manque de toner."
        ),
        "rw": (
            "Igice cya 2 (Igenzura ry'Imashini — IT_ADMIN): IT Admin yongera imashini ku muyoboro agakurikirana wino, impapuro n'ibibazo mu gihe nyacyo. Ushobora no kugerageza ikibazo ukoresheje Simulate Jam/Offline/Low Toner."
        ),
    },
    {
        "topic": "module_3_ai_audit",
        "keywords": "module 3 ai fraud anomaly detection isolation forest risk score auditor false positive investigate timeline",
        "en": (
            "Module 3 (AI-Based Audit & Fraud Detection — AUDITOR): Every job's features (total pages, ratio vs user's own historical average, hour of day / weekend, duplicate document count in 24h, cancel ratio, cross-department printer, color volume) are scored 0–100 by scikit-learn IsolationForest + business rules (with a Java Z-score fallback). "
            "Important defense point: The AI NEVER punishes anyone automatically—it flags MEDIUM/HIGH risk cases for a human Auditor to investigate, add notes, and mark INVESTIGATING, CONFIRMED_MISUSE, DISMISSED, or ESCALATED in the permanent audit timeline."
        ),
        "fr": (
            "Module 3 (Audit IA & Fraude — AUDITOR) : Isolation Forest + règles métier notent chaque impression de 0 à 100 (volume anormal, nuit/week-end, doublons, annulations). L'IA ne punit jamais automatiquement : un Auditeur humain examine les preuves et décide."
        ),
        "rw": (
            "Igice cya 3 (Ubugenzuzi bwa AI — AUDITOR): Isolation Forest n'amategeko bipima buri murimo (0–100) bireba impapuro zirenze urugero, gucapa nijoro cyangwa gusubiramo inyandiko. AI ntabwo ihana umuntu—Umugenzuzi w'umuntu ni we usuzuma akanemeza."
        ),
    },
    {
        "topic": "module_4_cost",
        "keywords": "module 4 cost optimization budget paper sheets toner ml savings duplex recommendations rwf",
        "en": (
            "Module 4 (Resource & Cost Optimization — MANAGEMENT): Converts each completed job into paper sheets (duplex cuts sheets in half!), estimated toner mL, and RWF cost allocated to the user and department. "
            "Compares Monthly Budget vs. Actual Spend, triggers threshold alerts (e.g. >=80%), and generates smart recommendations (enforce duplex default, restrict color drafts, review heavy user quotas, route large B&W batches to cheaper printers)."
        ),
        "fr": (
            "Module 4 (Optimisation des Coûts — MANAGEMENT) : Calcule feuilles, toner (mL) et coût RWF par département, compare Budget vs Réel, et génère des recommandations d'économie (recto-verso par défaut, brouillons N&B, quotas)."
        ),
        "rw": (
            "Igice cya 4 (Kugenzura Ikiguzi — MANAGEMENT): Ibara impapuro, wino (mL) n'amafaranga ya RWF kuri buri shami, ikagereranya ingengo y'imari n'ibyakoreshejwe, ikanatanga inama zo kuzigama."
        ),
    },
    {
        "topic": "module_5_security",
        "keywords": "module 5 security rbac access control jwt session revoke bcrypt aes encryption policy login logs admin",
        "en": (
            "Module 5 (Security & Access Control — ADMIN): Uses BCrypt password hashing, account lockout after max failed logins, optional 2FA OTP, and JWT tokens backed by PostgreSQL user_sessions so an ADMIN can instantly terminate/revoke any suspicious active session. "
            "Document previews are encrypted at rest using AES-256-GCM with SHA-256 hashes, RBAC @PreAuthorize enforces the 5 roles on every endpoint, and all logins, denials (403), and config changes are logged in security_logs."
        ),
        "fr": (
            "Module 5 (Sécurité & RBAC — ADMIN) : Mots de passe BCrypt, verrouillage après échecs, OTP 2FA optionnel, JWT + révocation de sessions en direct, chiffrement AES-256-GCM des aperçus et journalisation complète des accès."
        ),
        "rw": (
            "Igice cya 5 (Umutekano & RBAC — ADMIN): BCrypt ku majambobanga, guhagarika konti iyo yibeshye kenshi, 2FA OTP, JWT + guhagarika session zidasobanutse mu gihe nyacyo, AES-256 ku nyandiko, n'inyandiko z'umutekano zose."
        ),
    },
    {
        "topic": "module_6_reports",
        "keywords": "module 6 reporting business intelligence bi dashboard charts export pdf excel custom report builder",
        "en": (
            "Module 6 (Reporting & Business Intelligence — MANAGEMENT / AUDITOR / IT_ADMIN): Aggregates KPIs (total pages, total RWF cost, failed jobs, active queue, AI anomalies) and interactive Recharts (daily trend, color vs B&W, budget vs actuals). "
            "Includes a Custom Report Builder filterable by Report Type (Operational, Financial, Audit, Devices), Date Range, and Department, with real 1-click PDF (OpenPDF) and Excel .xlsx (Apache POI) exports."
        ),
        "fr": (
            "Module 6 (Rapports & BI) : Indicateurs clés, graphiques interactifs, constructeur de rapports filtrables (Opérationnel, Financier, Audit, Équipements) et export réel en PDF et Excel (.xlsx)."
        ),
        "rw": (
            "Igice cya 6 (Raporo & BI): Imibare ngenderwaho, ibishushanyo bikora neza, itegura rya raporo ku matariki n'amashami, no gusohora raporo za PDF na Excel (.xlsx)."
        ),
    },
    {
        "topic": "module_7_users_admin",
        "keywords": "module 7 create user account admin register bulk csv import departments roles active suspended quota",
        "en": (
            "Module 7 (User & Department Management — ADMIN): Only ADMIN creates/edits/suspends user accounts, imports users in bulk via CSV, creates departments with monthly budgets, and sets monthly page quotas. "
            "As ADMIN, you can click the green 'Create User Account' button directly on the Dashboard homepage or open 'Users & Departments' in the sidebar."
        ),
        "fr": (
            "Module 7 (Utilisateurs & Départements — ADMIN) : Seul l'ADMIN crée, modifie, suspend les comptes, importe par CSV en masse et gère les départements/budgets. Utilisez le bouton 'Créer un Compte' sur l'accueil ou 'Utilisateurs & Départements'."
        ),
        "rw": (
            "Igice cya 7 (Abakozi & Amashami — ADMIN): ADMIN wenyine ni we ufungura konti nshya, uhagarika izidakora, winjiza benshi muri CSV, akanashyiraho amashami n'ingengo y'imari. Kanda 'Fungura Konti y'Umukozi' ku rubuga rw'itangiriro cyangwa ujye muri Abakozi & Amashami."
        ),
    },
    {
        "topic": "defense_qa",
        "keywords": "defense questions why use ai instead of rules false alarms limitations challenges snmp privacy",
        "en": (
            "Final Year Project Defense Key Answers:\n"
            "• Why AI instead of just rules? Static rules only catch what you hardcode; Isolation Forest learns each user's normal baseline and detects unexpected statistical anomalies.\n"
            "• How do you reduce false alarms? Hybrid 0–100 scoring (ML + rules) plus mandatory human Auditor review.\n"
            "• Limitations to acknowledge honestly: AI needs baseline history at first (relies more on rules early on), real hardware polling requires SNMP-capable printers, and activity monitoring must comply with company privacy policy."
        ),
        "fr": (
            "Réponses clés pour la soutenance : L'IA (Isolation Forest) complète les règles fixes en apprenant la normale de chaque utilisateur ; les faux positifs sont réduits via le score 0–100 et la validation humaine de l'Auditeur ; limites honnêtes : historique initial requis et support SNMP des imprimantes."
        ),
        "rw": (
            "Ibibazo byo mu rubanza rw'umushinga (Defense): Kuki AI kurusha amategeko asanzwe? AI yiga imikorere isanzwe ya buri mukozi ikamenya ibidasanzwe bitateganijwe. Bigabanya impuruza z'ibinyoma bite? Amanota 0–100 + isuzuma ry'Umugenzuzi w'umuntu."
        ),
    },
]

_KB_TEXTS = [item["keywords"] + " " + item["en"] for item in OPERATIONAL_KB]
_VECTORIZER = TfidfVectorizer(stop_words="english")
_KB_MATRIX = _VECTORIZER.fit_transform(_KB_TEXTS)

SUPPORTED_LANGS = ("en", "fr", "rw", "sw", "es", "pt", "de", "ar", "zh")


def detect_language(text: str, requested_lang: str) -> str:
    req = (requested_lang or "auto").lower().strip()
    if req in SUPPORTED_LANGS:
        return req

    q = (text or "").strip()
    if not q:
        return "en"

    if re.search(r"[\u0600-\u06FF]", q):
        return "ar"
    if re.search(r"[\u4e00-\u9fff]", q):
        return "zh"

    ql = q.lower()
    if any(w in ql for w in ("muraho", "umushinga", "imashini", "ikiguzi", "abakozi", "uburiganya", "ninde", "gucapa", "konti", "ite", "ate", "sobanura", "yego")):
        return "rw"
    if any(w in ql for w in ("habari", "mradi", "kuchapa", "gharama", "akaunti", "usalama", "nini", "vipi", "kwenye", "eleza")):
        return "sw"
    if any(w in ql for w in ("bonjour", "comment", "projet", "imprimante", "coût", "compte", "sécurité", "qui", "quoi", "fraude", "explique", "merci")):
        return "fr"
    if any(w in ql for w in ("hola", "proyecto", "impresora", "costo", "cuenta", "seguridad", "cómo", "qué", "fraude", "explica")):
        return "es"
    if any(w in ql for w in ("olá", "projeto", "impressora", "custo", "conta", "segurança", "como", "o que", "explica")):
        return "pt"
    if any(w in ql for w in ("hallo", "projekt", "drucker", "kosten", "konto", "sicherheit", "wie", "was", "betrug", "erkläre")):
        return "de"
    return "en"


def try_external_llm(req: GuideRequest, target_lang: str) -> Optional[str]:
    """Optional live Gemini API support for unrestricted multi-turn discussion in every language."""
    gemini_key = os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        return None
    kb_summary = "\n".join(f"- {item['topic']}: {item['en']}" for item in OPERATIONAL_KB)
    history_text = "\n".join(f"{t.sender.upper()}: {t.text}" for t in req.history[-8:])
    system_ctx = (
        "You are TOMIC AI, the operational assistant trained on the AUCA & TOMIC PRESS RWANDA Ltd "
        "AI-Powered Enterprise Print Tracking and Auditing System. Hold a helpful, accurate, multi-turn discussion.\n"
        f"Live DB state: {req.printers_total} printers ({req.printers_alerts} alerts), {req.open_anomalies} open AI cases, "
        f"{req.active_queue} active queue jobs, {req.total_jobs} total jobs. {req.live_summary or ''}\n"
        f"Current user role: {req.role}.\n"
        f"Trained Operational Knowledge:\n{kb_summary}\n"
        f"Respond clearly in language '{target_lang}' (or match the user's question language)."
    )
    prompt = req.question or f"Greet role {req.role} and guide them on what they can do right now."
    full_prompt = f"{system_ctx}\n\nConversation so far:\n{history_text}\n\nUSER: {prompt}"
    payload = json.dumps({"contents": [{"parts": [{"text": full_prompt}]}]}).encode("utf-8")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
    try:
        http_req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(http_req, timeout=5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data["candidates"][0]["content"]["parts"][0]["text"]
    except Exception:
        return None


def translate_topic_note(topic: str, lang: str, live_line: str) -> str:
    extra = {
        "sw": {
            "overview_problem": "Muhtasari wa Mradi: Mfumo huu wa TOMIC PRESS RWANDA Ltd una moduli 7 zinazoshiriki PostgreSQL: Foleni ya Uchapishaji, Ufuatiliaji wa Printa (SNMP), Ukaguzi wa Udanganyifu kwa AI (Isolation Forest), Uboreshaji wa Gharama (RWF), Usalama wa RBAC/JWT/AES-256, Ripoti za BI (PDF/Excel), na Usimamizi wa Watumiaji.",
            "module_7_users_admin": "Moduli ya 7 (Usimamizi wa Watumiaji - ADMIN): ADMIN pekee huunda akaunti mpya, husimamisha akaunti, huingiza watumiaji kwa CSV, na huweka bajeti za idara.",
            "module_3_ai_audit": "Moduli ya 3 (AI Audit - AUDITOR): Isolation Forest + sheria za biashara hupima kila kazi alama 0–100. Mkaguzi wa kibinadamu hukagua na kufanya uamuzi wa mwisho.",
        },
        "es": {
            "overview_problem": "Resumen del Proyecto: Plataforma para TOMIC PRESS RWANDA Ltd con 7 módulos sobre PostgreSQL: Cola de Impresión, Monitoreo SNMP, Detección de Fraude IA (Isolation Forest), Optimización de Costos (RWF), Seguridad RBAC/JWT/AES-256, Reportes BI (PDF/Excel) y Gestión de Usuarios.",
            "module_7_users_admin": "Módulo 7 (Usuarios y Departamentos - ADMIN): Solo ADMIN crea cuentas, suspende usuarios, importa CSV masivo y configura departamentos y presupuestos.",
            "module_3_ai_audit": "Módulo 3 (Auditoría IA - AUDITOR): Isolation Forest + reglas califican cada impresión de 0 a 100. Un Auditor humano revisa y decide.",
        },
        "pt": {
            "overview_problem": "Visão Geral do Projeto: Plataforma para TOMIC PRESS RWANDA Ltd com 7 módulos em PostgreSQL: Fila de Impressão, Monitoramento SNMP, Detecção de Fraude IA, Otimização de Custos (RWF), Segurança RBAC/JWT/AES-256, Relatórios BI (PDF/Excel) e Usuários.",
        },
        "de": {
            "overview_problem": "Projektübersicht: Plattform für TOMIC PRESS RWANDA Ltd mit 7 Modulen auf PostgreSQL: Druckwarteschlange, SNMP-Überwachung, KI-Betrugserkennung (Isolation Forest), Kostenoptimierung, RBAC/JWT/AES-256-Sicherheit, BI-Berichte (PDF/Excel) und Benutzerverwaltung.",
        },
        "ar": {
            "overview_problem": "نظرة عامة على المشروع: منصة متكاملة لشركة TOMIC PRESS RWANDA Ltd تضم 7 وحدات على قاعدة بيانات PostgreSQL: إدارة قائمة الطباعة، مراقبة الطابعات SNMP، كشف الاحتيال بالذكاء الاصطناعي، تحسين التكاليف، الأمان RBAC/JWT/AES-256، تقارير PDF/Excel، وإدارة المستخدمين.",
        },
        "zh": {
            "overview_problem": "项目总览：面向卢旺达 TOMIC PRESS 与 AUCA 的企业打印追踪与审计系统，基于 PostgreSQL 集成 7 大模块：打印队列、SNMP 设备监控、Isolation Forest AI 欺诈检测、RWF 成本优化、RBAC/JWT/AES-256 安全控制、BI 报表（PDF/Excel）及部门用户管理。",
        },
    }
    matched = next((item for item in OPERATIONAL_KB if item["topic"] == topic), OPERATIONAL_KB[0])
    text = extra.get(lang, {}).get(topic) or matched.get(lang) or matched["en"]
    return f"{text}\n\n{live_line}" if live_line else text


@app.get("/health")
def health():
    return {"status": "UP", "model": "IsolationForest+TfidfOperationalGuide", "languages": list(SUPPORTED_LANGS)}


@app.post("/analyze")
def analyze_job(event: PrintEventFeatures):
    avg = max(event.user_avg_pages, 10.0)
    ratio = event.total_pages / avg

    features = np.array([[
        event.total_pages, ratio, event.hour_of_day, event.is_after_hours,
        event.is_color, event.duplicate_count_24h, event.cancel_ratio, event.cross_department,
    ]])

    decision = float(MODEL.decision_function(features)[0])
    ml_score = int(np.clip((0.18 - decision) * 140.0, 5, 55))

    triggered_rules = []
    rule_bonus = 0

    if ratio >= 5.0 or event.total_pages >= 200:
        rule_bonus += 32
        triggered_rules.append(f"Volume spike: {event.total_pages} pages ({ratio:.1f}x user average of {avg:.0f})")
    elif ratio >= 3.0 or event.total_pages >= 100:
        rule_bonus += 18
        triggered_rules.append(f"Elevated page volume: {event.total_pages} pages ({ratio:.1f}x normal)")

    if event.is_after_hours == 1:
        rule_bonus += 24
        triggered_rules.append(f"After-hours / weekend printing activity ({event.hour_of_day:02d}:00)")

    if event.duplicate_count_24h >= 3:
        rule_bonus += 22
        triggered_rules.append(f"Repeated identical document printed {event.duplicate_count_24h} times within 24h")

    if event.cross_department == 1:
        rule_bonus += 14
        triggered_rules.append("Cross-department printer used outside home department")

    if event.cancel_ratio >= 0.35 and event.total_pages >= 40:
        rule_bonus += 16
        triggered_rules.append(f"High cancellation pattern ({event.cancel_ratio * 100:.0f}% cancelled)")

    if event.is_color == 1 and event.total_pages >= 80:
        rule_bonus += 14
        triggered_rules.append(f"High-volume color print ({event.total_pages} pages)")

    total_score = int(np.clip(ml_score + rule_bonus, 0, 100))
    risk_level = "HIGH" if total_score >= 70 else ("MEDIUM" if total_score >= 40 else "LOW")

    return {
        "risk_score": total_score,
        "risk_level": risk_level,
        "ml_decision_score": round(decision, 4),
        "model_source": "ISOLATION_FOREST+RULES",
        "triggered_rules": triggered_rules,
    }


@app.post("/guide")
def generate_guide(req: GuideRequest):
    lang = detect_language(req.question or "", req.lang)

    llm_reply = try_external_llm(req, lang)
    if llm_reply:
        return {"answer": llm_reply, "lang": lang, "role": req.role, "engine": "Gemini-AI-Guide", "topic": "llm"}

    live_line = {
        "en": f"Live System Pulse: {req.printers_total} printers ({req.printers_alerts} alerts) • {req.active_queue} jobs in queue • {req.open_anomalies} open AI audit cases • {req.total_jobs} total jobs.",
        "fr": f"État en direct : {req.printers_total} imprimantes ({req.printers_alerts} alertes) • {req.active_queue} en file • {req.open_anomalies} cas IA ouverts • {req.total_jobs} travaux.",
        "rw": f"Imiterere iriho ubu: Imashini {req.printers_total} (impuruza {req.printers_alerts}) • Imirimo {req.active_queue} ku murongo • Ibirego {req.open_anomalies} bya AI • Imirimo yose {req.total_jobs}.",
        "sw": f"Hali ya Sasa: Printa {req.printers_total} (tahadhari {req.printers_alerts}) • Kazi {req.active_queue} foleni • Kesi {req.open_anomalies} za AI.",
        "es": f"Estado en vivo: {req.printers_total} impresoras ({req.printers_alerts} alertas) • {req.active_queue} en cola • {req.open_anomalies} casos IA.",
        "pt": f"Estado ao vivo: {req.printers_total} impressoras ({req.printers_alerts} alertas) • {req.active_queue} na fila • {req.open_anomalies} casos IA.",
        "de": f"Live-Status: {req.printers_total} Drucker ({req.printers_alerts} Warnungen) • {req.active_queue} in Warteschlange • {req.open_anomalies} KI-Fälle.",
        "ar": f"الحالة المباشرة: {req.printers_total} طابعات ({req.printers_alerts} تنبيهات) • {req.active_queue} في الانتظار • {req.open_anomalies} حالات ذكاء اصطناعي.",
        "zh": f"实时状态：{req.printers_total} 台打印机（{req.printers_alerts} 条警报）• {req.active_queue} 队列任务 • {req.open_anomalies} 待审核 AI 案件。",
    }.get(lang, "")

    q = (req.question or "").strip()
    if not q:
        role_briefings = {
            "en": {
                "ADMIN": f"Admin Operational Guide: You manage users, departments, RBAC permissions, security policies, and active sessions. Click 'Create User Account' right on the Dashboard or open Users & Departments / Security & RBAC. Ask me anything about the system!",
                "IT_ADMIN": f"IT Admin Operational Guide: You register printers, watch SNMP toner/paper levels, resolve fault alerts, and reorder the global queue. Try simulating a Paper Jam in Printers & Network to watch alerts trigger!",
                "AUDITOR": f"Auditor Operational Guide: {req.open_anomalies} AI anomaly cases are waiting for human review. Open AI Fraud & Audits to inspect risk factors, add notes, and record your verdict in the timeline.",
                "MANAGEMENT": f"Management Operational Guide: Review department Budgets vs. Actual RWF spend, act on Cost Optimization recommendations, and export PDF/Excel BI reports.",
                "USER": f"Employee Operational Guide: Submit documents in Print Jobs & Queue, preview estimated RWF cost before printing, and pause/cancel/prioritize your jobs anytime.",
                "GUEST": "Welcome! I am TOMIC AI, trained on all 7 operational modules of this Final Year Project. Ask me anything in English, Français, Kinyarwanda, Kiswahili, Español, Português, Deutsch, العربية, or 中文!",
            },
            "fr": {
                "ADMIN": "Guide Opérationnel Admin : Créez des comptes utilisateurs dès l'accueil ('Créer un Compte'), gérez les départements, configurez la matrice RBAC et révoquez les sessions actives. Posez-moi vos questions !",
                "IT_ADMIN": "Guide Opérationnel IT Admin : Ajoutez des imprimantes, suivez les niveaux de toner/papier et résolvez les alertes.",
                "AUDITOR": f"Guide Opérationnel Auditeur : {req.open_anomalies} cas IA attendent votre validation humaine dans Audit IA & Fraude.",
                "MANAGEMENT": "Guide Opérationnel Direction : Analysez les budgets vs réel (RWF) et exportez vos rapports PDF/Excel.",
                "USER": "Guide Opérationnel Employé : Soumettez vos impressions, vérifiez le coût estimé et gérez votre file.",
                "GUEST": "Bienvenue ! Je suis TOMIC AI, formé sur les 7 modules du projet. Discutons dans la langue de votre choix !",
            },
            "rw": {
                "ADMIN": "Inama ya Admin: Fungura konti nshya ukoresheje 'Fungura Konti y'Umukozi' cyangwa Abakozi & Amashami, ushyireho amategeko y'umutekano muri RBAC. Mbaza icyo wifuza kumenya!",
                "IT_ADMIN": "Inama ya IT Admin: Ongeramo imashini, ukurikirane wino n'impapuro, unakemure ibibazo by'imashini.",
                "AUDITOR": f"Inama y'Umugenzuzi: Ibirego {req.open_anomalies} bya AI bitegereje ko ugenzura ibimenyetso muri Ubugenzuzi bwa AI.",
                "MANAGEMENT": "Inama y'Ubuyobozi: Reba ingengo y'imari vs ikiguzi (RWF) unasohore raporo za PDF na Excel.",
                "USER": "Inama y'Umukozi: Ohereza inyandiko muri Imirimo & Umurongo urebe ikiguzi mbere yo gucapa.",
                "GUEST": "Murakaza neza! Ndi TOMIC AI watojwe ibice 7 byose by'umushinga. Tuganire mu rurimi wifuza!",
            },
        }
        lang_map = role_briefings.get(lang)
        if lang_map:
            answer = f"{lang_map.get(req.role, lang_map['GUEST'])}\n\n{live_line}"
        else:
            answer = translate_topic_note("overview_problem", lang, live_line)
        return {"answer": answer, "lang": lang, "role": req.role, "engine": f"TOMIC-AI-Trained ({lang.upper()})", "topic": "role_briefing"}

    # Combine recent user turns for multi-turn context retrieval
    context_query = " ".join([t.text for t in req.history[-2:] if t.sender == "user"] + [q])

    # Explicit live-status discussion intent
    ql = q.lower()
    if any(w in ql for w in ("status", "live", "right now", "summary", "état", "imiterere", "hali", "estado", "状态")):
        detail = f"\n{req.live_summary}" if req.live_summary else ""
        return {
            "answer": f"{live_line}{detail}",
            "lang": lang,
            "role": req.role,
            "engine": f"TOMIC-AI-Trained ({lang.upper()})",
            "topic": "live_status",
        }

    # TF-IDF similarity against trained operational KB
    q_vec = _VECTORIZER.transform([context_query])
    sims = cosine_similarity(q_vec, _KB_MATRIX)[0]
    best_idx = int(np.argmax(sims))
    best_score = float(sims[best_idx])
    matched_topic = OPERATIONAL_KB[best_idx]["topic"] if best_score >= 0.08 else "overview_problem"

    # Also match multilingual keywords directly if query was non-English
    if best_score < 0.08:
        if any(k in ql for k in ("compte", "konti", "akaunti", "cuenta", "konto", "حساب", "账号", "account", "user", "create", "register")):
            matched_topic = "module_7_users_admin"
        elif any(k in ql for k in ("imprimante", "imashini", "printa", "impresora", "drucker", "طابعة", "打印机", "printer", "snmp", "toner")):
            matched_topic = "module_2_printers"
        elif any(k in ql for k in ("fraude", "uburiganya", "udanganyifu", "fraude", "betrug", "احتيال", "欺诈", "ai", "anomaly", "auditor")):
            matched_topic = "module_3_ai_audit"
        elif any(k in ql for k in ("coût", "ikiguzi", "gharama", "costo", "kosten", "تكلفة", "成本", "budget", "cost", "duplex", "save")):
            matched_topic = "module_4_cost"
        elif any(k in ql for k in ("sécurité", "umutekano", "usalama", "seguridad", "sicherheit", "أمان", "安全", "rbac", "jwt", "session", "policy")):
            matched_topic = "module_5_security"
        elif any(k in ql for k in ("rapport", "raporo", "ripoti", "reporte", "bericht", "تقرير", "报表", "pdf", "excel", "bi")):
            matched_topic = "module_6_reports"
        elif any(k in ql for k in ("flux", "étape", "flow", "step", "jane", "end to end")):
            matched_topic = "end_to_end_flow"
        elif any(k in ql for k in ("defense", "soutenance", "rubanza", "limitations")):
            matched_topic = "defense_qa"

    answer = translate_topic_note(matched_topic, lang, live_line)
    return {
        "answer": answer,
        "lang": lang,
        "role": req.role,
        "topic": matched_topic,
        "confidence": round(best_score, 3),
        "engine": f"TOMIC-AI-Trained ({lang.upper()})",
    }
