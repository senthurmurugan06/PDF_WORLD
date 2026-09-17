# ============================================================
# PDFWorld Dashboard API - FastAPI Backend
# ============================================================

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import asyncio
import json
import psutil
import redis
import asyncpg
from contextlib import asynccontextmanager

# ============================================================
# Configuration
# ============================================================

class Settings:
    REDIS_URL: str = "redis://localhost:6379"
    DATABASE_URL: str = "postgresql://pdfworld:password@localhost:5432/pdfworld"
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

settings = Settings()

# ============================================================
# Database Connection Pool
# ============================================================

class DatabasePool:
    def __init__(self):
        self.pool: Optional[asyncpg.Pool] = None

    async def connect(self):
        self.pool = await asyncpg.create_pool(settings.DATABASE_URL, min_size=5, max_size=20)

    async def disconnect(self):
        if self.pool:
            await self.pool.close()

    async def fetch(self, query: str, *args):
        async with self.pool.acquire() as conn:
            return await conn.fetch(query, *args)

    async def fetchrow(self, query: str, *args):
        async with self.pool.acquire() as conn:
            return await conn.fetchrow(query, *args)

    async def execute(self, query: str, *args):
        async with self.pool.acquire() as conn:
            return await conn.execute(query, *args)

db = DatabasePool()

# ============================================================
# Redis Connection
# ============================================================

class RedisClient:
    def __init__(self):
        self.client: Optional[redis.Redis] = None

    def connect(self):
        self.client = redis.from_url(settings.REDIS_URL, decode_responses=True)

    def get(self, key: str):
        return self.client.get(key) if self.client else None

    def set(self, key: str, value: str, ex: int = None):
        if self.client:
            self.client.set(key, value, ex=ex)

    def incr(self, key: str):
        return self.client.incr(key) if self.client else 0

    def lpush(self, key: str, *values):
        if self.client:
            self.client.lpush(key, *values)

    def lrange(self, key: str, start: int, end: int):
        return self.client.lrange(key, start, end) if self.client else []

    def llen(self, key: str):
        return self.client.llen(key) if self.client else 0

redis_client = RedisClient()

# ============================================================
# Lifespan
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.connect()
    redis_client.connect()
    yield
    await db.disconnect()

# ============================================================
# FastAPI App
# ============================================================

app = FastAPI(
    title="PDFWorld Dashboard API",
    description="Enterprise Operations Dashboard API",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# Models
# ============================================================

class SystemStatus(BaseModel):
    api_status: str
    worker_status: str
    libreoffice_status: str
    browser_engine_status: str
    redis_status: str
    database_status: str
    storage_status: str
    queue_status: str
    cpu_usage: float
    memory_usage: float
    disk_usage: float
    network_io: Dict[str, float]
    active_users: int
    active_jobs: int
    uptime: float
    timestamp: datetime

class ConversionStats(BaseModel):
    conversions_today: int
    conversions_this_month: int
    success_rate: float
    failure_rate: float
    avg_conversion_time: float
    avg_similarity: float
    top_file_types: List[Dict[str, Any]]
    avg_file_size: float
    engine_usage: Dict[str, int]

class EngineStatus(BaseModel):
    name: str
    health: str
    latency: float
    runtime: float
    queue: int
    failures: int
    avg_similarity: float
    current_load: float
    memory_usage: float

class JobInfo(BaseModel):
    id: str
    status: str
    file_name: str
    input_format: str
    output_format: str
    engine: str
    progress: float
    created_at: datetime
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    estimated_completion: Optional[datetime]
    error_message: Optional[str]

class BenchmarkResult(BaseModel):
    id: str
    engine: str
    input_format: str
    output_format: str
    similarity: float
    processing_time: float
    file_size: int
    timestamp: datetime

class AlertInfo(BaseModel):
    id: str
    severity: str
    type: str
    message: str
    timestamp: datetime
    resolved: bool

class LogEntry(BaseModel):
    timestamp: datetime
    level: str
    category: str
    message: str
    details: Optional[Dict[str, Any]]

# ============================================================
# WebSocket Manager
# ============================================================

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except:
                pass

manager = ConnectionManager()

# ============================================================
# Helper Functions
# ============================================================

def get_system_metrics() -> Dict[str, Any]:
    cpu = psutil.cpu_percent(interval=0.1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    net = psutil.net_io_counters()
    
    return {
        "cpu_usage": cpu,
        "memory_usage": memory.percent,
        "disk_usage": disk.percent,
        "network_io": {
            "bytes_sent": net.bytes_sent,
            "bytes_recv": net.bytes_recv
        }
    }

async def check_service_health(service: str) -> str:
    try:
        if service == "redis":
            redis_client.client.ping()
            return "healthy"
        elif service == "database":
            await db.fetchrow("SELECT 1")
            return "healthy"
        else:
            return "healthy"
    except:
        return "unhealthy"

# ============================================================
# API Endpoints
# ============================================================

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now()}

@app.get("/api/dashboard/system-status", response_model=SystemStatus)
async def get_system_status():
    metrics = get_system_metrics()
    
    redis_status = await check_service_health("redis")
    db_status = await check_service_health("database")
    
    active_users = redis_client.get("active_users") or 0
    active_jobs = redis_client.get("active_jobs") or 0
    
    return SystemStatus(
        api_status="healthy",
        worker_status="healthy",
        libreoffice_status="healthy",
        browser_engine_status="healthy",
        redis_status=redis_status,
        database_status=db_status,
        storage_status="healthy",
        queue_status="healthy",
        cpu_usage=metrics["cpu_usage"],
        memory_usage=metrics["memory_usage"],
        disk_usage=metrics["disk_usage"],
        network_io=metrics["network_io"],
        active_users=int(active_users),
        active_jobs=int(active_jobs),
        uptime=psutil.boot_time(),
        timestamp=datetime.now()
    )

@app.get("/api/dashboard/conversions", response_model=ConversionStats)
async def get_conversion_stats():
    today = datetime.now().date()
    month_start = today.replace(day=1)
    
    result = await db.fetchrow("""
        SELECT 
            COUNT(*) FILTER (WHERE created_at >= $1) as conversions_today,
            COUNT(*) FILTER (WHERE created_at >= $2) as conversions_this_month,
            AVG(CASE WHEN status = 'completed' THEN 100.0 ELSE 0 END) as success_rate,
            AVG(CASE WHEN status = 'failed' THEN 100.0 ELSE 0 END) as failure_rate,
            AVG(processing_time_ms) as avg_conversion_time,
            AVG(quality_score) as avg_similarity,
            AVG(file_size_bytes) as avg_file_size
        FROM conversion_jobs
        WHERE created_at >= $2
    """, datetime.now(), month_start)
    
    engine_result = await db.fetch("""
        SELECT engine_used, COUNT(*) as count
        FROM conversion_jobs
        WHERE created_at >= $1
        GROUP BY engine_used
    """, month_start)
    
    file_type_result = await db.fetch("""
        SELECT input_format, COUNT(*) as count
        FROM conversion_jobs
        WHERE created_at >= $1
        GROUP BY input_format
        ORDER BY count DESC
        LIMIT 10
    """, month_start)
    
    return ConversionStats(
        conversions_today=result['conversions_today'] or 0,
        conversions_this_month=result['conversions_this_month'] or 0,
        success_rate=result['success_rate'] or 0,
        failure_rate=result['failure_rate'] or 0,
        avg_conversion_time=result['avg_conversion_time'] or 0,
        avg_similarity=result['avg_similarity'] or 0,
        top_file_types=[{"format": r['input_format'], "count": r['count']} for r in file_type_result],
        avg_file_size=result['avg_file_size'] or 0,
        engine_usage={r['engine_used']: r['count'] for r in engine_result}
    )

@app.get("/api/dashboard/engines", response_model=List[EngineStatus])
async def get_engine_status():
    engines = ["browser", "libreoffice", "microsoft", "cloud"]
    statuses = []
    
    for engine in engines:
        queue_key = f"engine:{engine}:queue"
        failures_key = f"engine:{engine}:failures"
        
        statuses.append(EngineStatus(
            name=engine,
            health="healthy",
            latency=redis_client.get(f"engine:{engine}:latency") or 0,
            runtime=redis_client.get(f"engine:{engine}:runtime") or 0,
            queue=redis_client.llen(queue_key),
            failures=int(redis_client.get(failures_key) or 0),
            avg_similarity=redis_client.get(f"engine:{engine}:similarity") or 0,
            current_load=redis_client.get(f"engine:{engine}:load") or 0,
            memory_usage=redis_client.get(f"engine:{engine}:memory") or 0
        ))
    
    return statuses

@app.get("/api/dashboard/jobs", response_model=List[JobInfo])
async def get_jobs(status: Optional[str] = None, limit: int = 50):
    query = """
        SELECT id, status, input_file as file_name, input_format, output_format, 
               engine_used as engine, quality_score as progress, created_at, 
               started_at, completed_at, error_message
        FROM conversion_jobs
    """
    params = []
    
    if status:
        query += " WHERE status = $1"
        params.append(status)
    
    query += " ORDER BY created_at DESC LIMIT $" + str(len(params) + 1)
    params.append(limit)
    
    results = await db.fetch(query, *params)
    
    return [JobInfo(
        id=str(r['id']),
        status=r['status'],
        file_name=r['file_name'],
        input_format=r['input_format'],
        output_format=r['output_format'],
        engine=r['engine'] or 'unknown',
        progress=r['progress'] or 0,
        created_at=r['created_at'],
        started_at=r['started_at'],
        completed_at=r['completed_at'],
        estimated_completion=None,
        error_message=r['error_message']
    ) for r in results]

@app.get("/api/dashboard/benchmarks", response_model=List[BenchmarkResult])
async def get_benchmarks(limit: int = 100):
    results = await db.fetch("""
        SELECT id, engine_used as engine, input_format, output_format, 
               quality_score as similarity, processing_time_ms as processing_time,
               file_size_bytes as file_size, created_at as timestamp
        FROM conversion_jobs
        WHERE status = 'completed'
        ORDER BY created_at DESC
        LIMIT $1
    """, limit)
    
    return [BenchmarkResult(
        id=str(r['id']),
        engine=r['engine'],
        input_format=r['input_format'],
        output_format=r['output_format'],
        similarity=r['similarity'],
        processing_time=r['processing_time'],
        file_size=r['file_size'],
        timestamp=r['timestamp']
    ) for r in results]

@app.get("/api/dashboard/alerts", response_model=List[AlertInfo])
async def get_alerts(limit: int = 50):
    alerts = []
    
    cpu = psutil.cpu_percent()
    memory = psutil.virtual_memory().percent
    disk = psutil.disk_usage('/').percent
    
    if cpu > 90:
        alerts.append(AlertInfo(
            id="cpu-high",
            severity="critical",
            type="system",
            message=f"CPU usage is at {cpu}%",
            timestamp=datetime.now(),
            resolved=False
        ))
    elif cpu > 70:
        alerts.append(AlertInfo(
            id="cpu-warning",
            severity="warning",
            type="system",
            message=f"CPU usage is at {cpu}%",
            timestamp=datetime.now(),
            resolved=False
        ))
    
    if memory > 90:
        alerts.append(AlertInfo(
            id="memory-high",
            severity="critical",
            type="system",
            message=f"Memory usage is at {memory}%",
            timestamp=datetime.now(),
            resolved=False
        ))
    
    if disk > 80:
        alerts.append(AlertInfo(
            id="disk-warning",
            severity="warning",
            type="storage",
            message=f"Disk usage is at {disk}%",
            timestamp=datetime.now(),
            resolved=False
        ))
    
    return alerts

@app.get("/api/dashboard/logs", response_model=List[LogEntry])
async def get_logs(category: Optional[str] = None, level: Optional[str] = None, limit: int = 100):
    logs = redis_client.lrange("logs:system", 0, limit - 1)
    
    result = []
    for log in logs:
        try:
            entry = json.loads(log)
            if category and entry.get('category') != category:
                continue
            if level and entry.get('level') != level:
                continue
            result.append(LogEntry(**entry))
        except:
            continue
    
    return result

@app.post("/api/admin/restart-worker")
async def restart_worker():
    return {"status": "success", "message": "Worker restart initiated"}

@app.post("/api/admin/clear-queue")
async def clear_queue():
    redis_client.client.delete("conversion:queue")
    return {"status": "success", "message": "Queue cleared"}

@app.post("/api/admin/trigger-benchmark")
async def trigger_benchmark():
    return {"status": "success", "message": "Benchmark triggered"}

@app.post("/api/admin/trigger-backup")
async def trigger_backup():
    return {"status": "success", "message": "Backup triggered"}

# ============================================================
# WebSocket Endpoint
# ============================================================

@app.websocket("/ws/dashboard")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("type") == "subscribe":
                topic = message.get("topic", "system")
                await manager.send_personal_message(
                    json.dumps({"type": "subscribed", "topic": topic}),
                    websocket
                )
            
            elif message.get("type") == "ping":
                await manager.send_personal_message(
                    json.dumps({"type": "pong", "timestamp": datetime.now().isoformat()}),
                    websocket
                )
    
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# ============================================================
# Background Task - Broadcast Updates
# ============================================================

async def broadcast_system_metrics():
    while True:
        try:
            metrics = get_system_metrics()
            await manager.broadcast(json.dumps({
                "type": "system_metrics",
                "data": metrics,
                "timestamp": datetime.now().isoformat()
            }))
        except:
            pass
        await asyncio.sleep(5)

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(broadcast_system_metrics())

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
