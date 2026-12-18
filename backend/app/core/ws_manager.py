from fastapi import WebSocket


class WebSocketManager:
    def __init__(self) -> None:
        self.event_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.event_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.event_connections:
            self.event_connections.remove(websocket)

    async def broadcast(self, message: dict) -> None:
        stale: list[WebSocket] = []
        for connection in self.event_connections:
            try:
                await connection.send_json(message)
            except Exception:
                stale.append(connection)
        for conn in stale:
            self.disconnect(conn)


ws_manager = WebSocketManager()

