"""
Requerimientos funcionales (RF-###) con el mismo flujo que las reglas de negocio (RN-###), y el apartado para leer el
documento de requisitos y corregir lo que se sacó de él (editar, quitar y agregar a mano).
"""

import pytest

from app.analyses import reglas
from app.analysis import ia_voy_reglas
from app.projects import reglas_importar as importar
from tests.test_analysis import URL, wait_done
from tests.test_reglas import correr, repo
from tests.test_reglas_importar import docx

MIXTO = '''[proyecto]
nombre  = "Tienda"
formato = 2

[[regla]]
id          = "RN-001"
titulo      = "El stock nunca es negativo"
descripcion = "No se vende más de lo que hay."
severidad   = "alta"
tipo        = "datos"
estado      = "aprobada"
dudas       = []

  [[regla.escenario]]
  dado     = "un producto con stock 3"
  cuando   = "se venden 5"
  entonces = "se rechaza y el stock sigue en 3"

[[regla]]
id          = "RF-001"
titulo      = "Registrar un producto"
descripcion = "El sistema permite registrar un producto con nombre y precio."
severidad   = "media"
tipo        = "flujo"
estado      = "borrador"
fuente      = "Requisitos.docx · §2"
cita        = "El sistema debe permitir registrar productos"
dudas       = []

  [[regla.escenario]]
  dado     = "un catálogo vacío"
  cuando   = "se registra «Lápiz» a 10 pesos"
  entonces = "el catálogo tiene 1 producto"
'''


# ─── Formato: RN y RF en el mismo archivo ───


def test_rn_y_rf_conviven_y_la_clase_sale_del_prefijo():
    rs = reglas.parse(MIXTO)
    assert [r.id for r in rs.rules] == ["RN-001", "RF-001"] and rs.warnings == []
    assert [reglas.is_requirement(r.id) for r in rs.rules] == [False, True]


def test_un_id_que_no_es_rn_ni_rf_no_vale():
    with pytest.raises(reglas.RulesError):
        reglas.parse(MIXTO.replace('"RF-001"', '"RX-001"'))


def test_las_pruebas_test_rf_se_ligan_al_requerimiento(tmp_path):
    prueba = "def test_rf001_registrar():\n    pass\n\ndef test_rn001_stock():\n    pass\n"
    root, files = repo(tmp_path, {"reglas_negocio.toml": MIXTO.replace('estado      = "borrador"', 'estado      = "aprobada"'), "tests/test_tienda.py": prueba, "app.py": "x = 1\n"})
    check = correr(root, files)
    assert {r.rule.id for r in check.results} == {"RN-001", "RF-001"}
    assert not any("no está en" in w for w in check.warnings)
    assert ia_voy_reglas.ID_RE.match("RF-001") and ia_voy_reglas.NAME_RE.match("test_rf001_x")


def test_ids_separados_por_clase():
    rules = [{"clase": "regla"}, {"clase": "requerimiento"}, {"clase": "regla"}, {"clase": "requerimiento"}, {}]
    assert importar.ids_for(rules) == ["RN-001", "RF-001", "RN-002", "RF-002", "RN-003"]
    assert importar.next_rule_id(MIXTO, "RF") == "RF-002" and importar.next_rule_id(MIXTO) == "RN-002"


def test_el_importador_arma_rn_y_rf():
    rules = [
        {"clase": "regla", "titulo": "Stock", "descripcion": "Nunca negativo.", "severidad": "alta", "tipo": "datos", "dudas": [], "escenarios": []},
        {"clase": "requerimiento", "titulo": "Alta de producto", "descripcion": "Se registra un producto.", "severidad": "media", "tipo": "flujo", "dudas": [],
         "escenarios": [{"dado": "catálogo vacío", "cuando": "se registra uno", "entonces": "hay 1"}]},
    ]
    rs = reglas.parse(importar.build_toml("Tienda", "Requisitos.docx", rules))
    assert [r.id for r in rs.rules] == ["RN-001", "RF-001"] and all(r.status == "borrador" for r in rs.rules)


def test_cambiar_los_ejemplos_sin_tocar_lo_demas():
    text = reglas.set_scenarios(MIXTO, "RF-001", [("dos productos", "se borra uno", "queda 1"), ("uno", "se borra", "queda vacío")])
    rs = reglas.parse(text)
    assert [(s.given, s.then) for s in rs.rules[1].scenarios] == [("dos productos", "queda 1"), ("uno", "queda vacío")]
    assert rs.rules[0] == reglas.parse(MIXTO).rules[0]
    # Sin ejemplos
    assert reglas.parse(reglas.set_scenarios(MIXTO, "RF-001", [])).rules[1].scenarios == ()
    with pytest.raises(reglas.RulesError):
        reglas.set_scenarios(MIXTO, "RF-404", [])


# ─── Endpoints ───


@pytest.fixture
def rid(client) -> str:
    return wait_done(client, client.post("/api/analyze", json={"url": URL}).json()["job_id"])["repo_id"]


def _rules(body: dict) -> dict[str, dict]:
    return {r["id"]: r for r in body["uploaded"]["rules"]}


def test_la_vista_dice_la_clase(client, rid):
    body = client.put(f"/api/projects/{rid}/reglas", json={"content": MIXTO}).json()
    assert {k: r["clase"] for k, r in _rules(body).items()} == {"RN-001": "regla", "RF-001": "requerimiento"}


def test_editar_lo_que_salio_del_documento(client, rid):
    client.put(f"/api/projects/{rid}/reglas", json={"content": MIXTO})
    res = client.put(f"/api/projects/{rid}/reglas/regla/RF-001", json={
        "title": "Registrar un producto nuevo", "severity": "alta",
        "scenarios": [{"given": "un catálogo vacío", "when": "se registra «Goma»\na 5 pesos", "then": "hay 1 producto"}],
    })
    assert res.status_code == 200, res.text
    rule = _rules(res.json())["RF-001"]
    assert rule["title"] == "Registrar un producto nuevo" and rule["severity"] == "alta"
    # Los saltos de línea se aplanan: el TOML sigue siendo válido
    assert rule["scenarios"] == [{"given": "un catálogo vacío", "when": "se registra «Goma» a 5 pesos", "then": "hay 1 producto"}]
    assert res.json()["messages"][0] == "RF-001 guardado"

    # Una aprobada que cambia de texto vuelve a borrador
    res = client.put(f"/api/projects/{rid}/reglas/regla/RN-001", json={"description": "No se vende más de lo que hay en almacén."})
    assert _rules(res.json())["RN-001"]["status"] == "borrador" and "volvió a borrador" in res.json()["messages"][1]
    # Cambiar solo la gravedad no la regresa
    client.post(f"/api/projects/{rid}/reglas/estado", json={"ids": ["RN-001"], "status": "aprobada"})
    res = client.put(f"/api/projects/{rid}/reglas/regla/RN-001", json={"severity": "media"})
    assert _rules(res.json())["RN-001"]["status"] == "aprobada"

    assert client.put(f"/api/projects/{rid}/reglas/regla/RF-404", json={"title": "x"}).status_code == 404
    assert client.put(f"/api/projects/{rid}/reglas/regla/RF-001", json={"title": "   "}).status_code == 422


def test_quitar_y_agregar_a_mano(client, rid):
    client.put(f"/api/projects/{rid}/reglas", json={"content": MIXTO})
    body = client.post(f"/api/projects/{rid}/reglas/manual", json={
        "clase": "requerimiento", "title": "Buscar productos", "description": "Se buscan productos por nombre.", "tipo": "flujo",
        "scenarios": [{"given": "«Lápiz» y «Goma»", "when": "se busca «lá»", "then": "sale «Lápiz»"}],
    }).json()
    rule = _rules(body)["RF-002"]
    assert rule["status"] == "borrador" and rule["clase"] == "requerimiento" and rule["source"] == "Escrita por el equipo"
    assert body["messages"] == ["RF-002 agregado en borrador"]
    body = client.post(f"/api/projects/{rid}/reglas/manual", json={"title": "Precio positivo", "description": "El precio es mayor a 0."}).json()
    assert "RN-002" in _rules(body) and body["messages"] == ["RN-002 agregada en borrador"]

    body = client.delete(f"/api/projects/{rid}/reglas/regla/RF-001").json()
    assert "RF-001" not in _rules(body) and body["messages"] == ["RF-001 quitado"]
    assert client.delete(f"/api/projects/{rid}/reglas/regla/RF-001").status_code == 404


def test_agregar_a_mano_sin_reglas_todavia(client, rid):
    body = client.post(f"/api/projects/{rid}/reglas/manual", json={"clase": "requerimiento", "title": "Login", "description": "El usuario entra con correo y contraseña."}).json()
    assert list(_rules(body)) == ["RF-001"]


def test_el_texto_del_documento_se_lee_y_verifica_las_citas(client, rid, settings):
    from app.analyses.reglas_store import RulesStore
    from app.db import session

    assert client.get(f"/api/projects/{rid}/reglas/texto").json()["origin"] != "subido"
    data = docx("Requisitos", "El sistema debe permitir registrar productos con nombre y precio.")
    with session(settings.database_path) as conn:
        RulesStore(conn).save_document(rid, "Requisitos.docx", importar.readable_text("Requisitos.docx", data))
    body = client.get(f"/api/projects/{rid}/reglas/texto").json()
    assert body["name"] == "Requisitos.docx" and body["origin"] == "subido" and "registrar productos" in body["text"]

    client.put(f"/api/projects/{rid}/reglas", json={"content": MIXTO})
    rule = _rules(client.put(f"/api/projects/{rid}/reglas/regla/RF-001", json={"quote": "El sistema debe permitir registrar productos"}).json())["RF-001"]
    assert rule["quote_ok"] is True
    res = client.put(f"/api/projects/{rid}/reglas/regla/RF-001", json={"quote": "Algo que no dice el documento"}).json()
    assert _rules(res)["RF-001"]["quote_ok"] is False and any("no aparece tal cual" in m for m in res["messages"])


def test_el_documento_se_guarda_al_importarlo(client, rid, monkeypatch):
    import base64
    from types import SimpleNamespace

    from app.projects import reglas as rutas

    seen = {}
    monkeypatch.setattr(rutas, "_remember_document", lambda store, repo_id, name, data: seen.update(name=name, repo=repo_id))
    monkeypatch.setattr(rutas.importar, "extract", lambda *a, **k: SimpleNamespace(count=0, doubts=[], content="", model="x"))
    from app.assistant import router as assistant_router

    client.app.dependency_overrides[assistant_router.get_llm] = lambda: object()
    data = docx("El sistema debe permitir registrar productos.")
    res = client.post("/api/reglas/importar", json={"filename": "Requisitos.docx", "data": base64.b64encode(data).decode(), "project_id": rid})
    assert res.status_code == 422 and "requerimientos funcionales" in res.json()["error"]["message"]
    assert seen == {"name": "Requisitos.docx", "repo": rid}


def test_el_requerimiento_lleva_actor():
    rule = {"clase": "requerimiento", "actor": "agente de soporte", "titulo": "Buscar un ticket por folio", "descripcion": "Como agente, quiero buscar tickets.",
            "severidad": "alta", "tipo": "flujo", "dudas": [], "escenarios": []}
    regla = {**rule, "clase": "regla", "actor": "nadie"}
    rs = reglas.parse(importar.build_toml("Tienda", "Requisitos.docx", [rule, regla]))
    assert rs.rules[0].actor == "agente de soporte"
    # A una regla de negocio no se le pone actor
    assert rs.rules[1].actor is None


def test_editar_y_agregar_con_actor(client, rid):
    client.put(f"/api/projects/{rid}/reglas", json={"content": MIXTO})
    body = client.put(f"/api/projects/{rid}/reglas/regla/RF-001", json={"actor": "cajero"}).json()
    assert _rules(body)["RF-001"]["actor"] == "cajero"
    body = client.post(f"/api/projects/{rid}/reglas/manual", json={"clase": "requerimiento", "actor": "gerente", "title": "Ver ventas del día", "description": "Como gerente, quiero ver las ventas."}).json()
    assert _rules(body)["RF-002"]["actor"] == "gerente"


# ─── Al leer el documento: RN como en el programa original, RF con la estructura «El sistema debe + verbo + a quién + qué hará» ───



def test_el_requerimiento_debe_tener_la_estructura():
    bien = {"clase": "requerimiento", "descripcion": "El sistema debe permitir al organizador registrar escuderías con nombre y país.", "dudas": []}
    mal = {"clase": "requerimiento", "descripcion": "Registrar escuderías.", "dudas": []}
    regla = {"clase": "regla", "descripcion": "Una escudería tiene como máximo dos pilotos activos.", "dudas": []}
    importar.check_requirement_form([bien, mal, regla])
    assert bien["dudas"] == [] and regla["dudas"] == [] and mal["dudas"] == [importar.RF_FORM_DOUBT]


def test_el_lector_pide_la_estructura_de_los_requerimientos():
    assert "«El sistema debe» + VERBO EN INFINITIVO + A QUIÉN + QUÉ HARÁ" in importar.SYSTEM
    # Las reglas de negocio siguen como en el programa original: la IA las redacta y separa las compuestas
    assert "Separa SIEMPRE las reglas compuestas" in importar.SYSTEM and "un requerimiento funcional no se divide" in importar.SYSTEM
