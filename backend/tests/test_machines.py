from tests.conftest import auth_headers


def _register(client, email: str, name: str = "Engineer") -> str:
    r = client.post(
        "/api/auth/register",
        json={"full_name": name, "email": email, "password": "Password123!"},
    )
    assert r.status_code == 201
    return r.json()["access_token"]


def test_machine_crud_and_ownership_isolation(client):
    tok_a = _register(client, "owner_a@predixora.ai", "Owner A")
    tok_b = _register(client, "owner_b@predixora.ai", "Owner B")

    # Create machine for A
    c = client.post(
        "/api/machines",
        headers=auth_headers(tok_a),
        json={
            "name": "Conveyor Motor A1",
            "asset_code": "mtr-a1",
            "machine_type": "Induction Motor",
            "location": "Bay 3",
            "description": "Primary pallet line motor",
        },
    )
    assert c.status_code == 201
    machine = c.json()
    assert machine["asset_code"] == "MTR-A1"
    mid = machine["id"]

    # Duplicate asset code rejected for same user
    dup = client.post(
        "/api/machines",
        headers=auth_headers(tok_a),
        json={"name": "Dup", "asset_code": "MTR-A1"},
    )
    assert dup.status_code == 409

    # Owner B CANNOT view, edit, or delete Owner A's machine
    assert client.get(f"/api/machines/{mid}", headers=auth_headers(tok_b)).status_code == 404
    assert client.put(f"/api/machines/{mid}", headers=auth_headers(tok_b), json={"name": "Hacked"}).status_code == 404
    assert client.delete(f"/api/machines/{mid}", headers=auth_headers(tok_b)).status_code == 404

    # Owner A can update and list
    u = client.put(
        f"/api/machines/{mid}",
        headers=auth_headers(tok_a),
        json={"location": "Bay 4", "status": "warning"},
    )
    assert u.status_code == 200
    assert u.json()["location"] == "Bay 4"
    assert u.json()["status"] == "warning"

    lst = client.get("/api/machines", headers=auth_headers(tok_a))
    assert lst.status_code == 200
    assert any(m["id"] == mid for m in lst.json())

    # Owner A deletes cleanly
    d = client.delete(f"/api/machines/{mid}", headers=auth_headers(tok_a))
    assert d.status_code == 200
    assert client.get(f"/api/machines/{mid}", headers=auth_headers(tok_a)).status_code == 404
