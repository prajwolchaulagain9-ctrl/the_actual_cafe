import httpx
import asyncio

async def test():
    async with httpx.AsyncClient(base_url="http://localhost:8000/api/v1") as client:
        # First login or just try to create order without auth
        resp = await client.post("/orders", json={
            "order_type": "takeaway",
            "items": [{"menu_item_id": "00000000-0000-0000-0000-000000000000", "quantity": 1}]
        })
        print(resp.status_code)
        print(resp.text)

if __name__ == "__main__":
    asyncio.run(test())
