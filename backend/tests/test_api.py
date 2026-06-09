import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import get_db
from app.services.cache_service import cache_service

client = TestClient(app)

def test_get_medicines():
    """Verify medicines query endpoint returns correct structure and paginates."""
    response = client.get("/api/medicines?limit=2")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data
    assert "categories" in data
    assert len(data["items"]) <= 2

def test_get_medicine_detail():
    """Verify detail query returns correct medicine model attributes."""
    # Fetch first drug
    response = client.get("/api/medicines?limit=1")
    assert response.status_code == 200
    items = response.json()["items"]
    if not items:
        pytest.skip("No medicines in DB to test detail lookup.")
        
    drug_id = items[0]["ID"]
    
    # Get details
    detail_resp = client.get(f"/api/medicines/{drug_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["ID"] == drug_id
    assert "TenThuoc" in detail_resp.json()

def test_create_and_cancel_order_with_custom_price():
    """Verify custom price order lifecycle: creation, calculation, and stock rollback."""
    # 1. Fetch medicine to test
    resp = client.get("/api/medicines?limit=1")
    assert resp.status_code == 200
    items = resp.json()["items"]
    if not items:
        pytest.skip("No medicines in DB to test order.")
    drug = items[0]
    
    # Remember starting stock
    start_stock = drug["SoLuongTon"]
    
    # 2. Create order with custom price
    custom_price = 450
    quantity = 3
    payload = {
        "TenKhachHang": "PyTest Customer",
        "Items": [
            {
                "ThuocID": drug["ID"],
                "SoLuong": quantity,
                "GiaBanCustom": custom_price
            }
        ]
    }
    
    # Create order
    create_resp = client.post("/api/orders", json=payload)
    assert create_resp.status_code == 200
    order = create_resp.json()
    order_id = order["ID"]
    assert order["TongTien"] == custom_price * quantity
    
    # Verify stock decremented
    drug_resp = client.get(f"/api/medicines/{drug['ID']}")
    assert drug_resp.json()["SoLuongTon"] == start_stock - quantity
    
    # 3. Verify detail record has custom price
    detail_resp = client.get(f"/api/orders/{order_id}")
    assert detail_resp.status_code == 200
    details = detail_resp.json()["details"]
    assert len(details) > 0
    assert details[0]["GiaBanLucMua"] == custom_price
    
    # 4. Cancel order (delete) and verify stock incremented back
    delete_resp = client.delete(f"/api/orders/{order_id}")
    assert delete_resp.status_code == 200
    
    drug_after = client.get(f"/api/medicines/{drug['ID']}")
    assert drug_after.json()["SoLuongTon"] == start_stock

def test_dashboard_stats_caching():
    """Verify that dashboard query results are cached and mutations invalidate cache."""
    # Clear cache first to ensure starting point
    cache_service.delete("dashboard_stats")
    
    # Fetch stats (populates cache)
    resp1 = client.get("/api/dashboard/stats")
    assert resp1.status_code == 200
    data1 = resp1.json()
    
    # Verify cached data exists in cache_service
    cached = cache_service.get("dashboard_stats")
    assert cached is not None
    assert cached["total_medicines"] == data1["total_medicines"]
    
    # Modifying a medicine should invalidate the cache
    # Let's update a drug's name or stock slightly
    resp = client.get("/api/medicines?limit=1")
    drug = resp.json()["items"][0]
    
    update_payload = {"SoLuongTon": drug["SoLuongTon"]}
    update_resp = client.put(f"/api/medicines/{drug['ID']}", json=update_payload)
    assert update_resp.status_code == 200
    
    # Cache should be invalidated (None)
    assert cache_service.get("dashboard_stats") is None
