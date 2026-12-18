import logging
import os
import sys
from fastapi import FastAPI, HTTPException

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    stream=sys.stdout,
)
logger = logging.getLogger("payment-api")

app = FastAPI(title="Payment API (SentinelOps Target App)")


@app.get("/health")
def health():
    return {"status": "healthy", "service": "payment-api"}


@app.post("/simulate/db-timeout")
def simulate_db_timeout():
    logger.error(
        "ERROR HikariPool-1 - Connection is not available, request timed out after 30005ms.\n"
        "java.sql.SQLTransientConnectionException: Connection pool exhausted"
    )
    raise HTTPException(status_code=503, detail="Database connection pool exhausted")


@app.post("/simulate/oom")
def simulate_oom():
    logger.critical("CRITICAL java.lang.OutOfMemoryError: Java heap space exceeded 512MB limit")
    # Exit with OOM-like code so Docker restart policies or SentinelOps can recover it
    os._exit(137)


@app.post("/simulate/500-crash")
def simulate_500_crash():
    logger.error("ERROR 500 Internal Server Error: Unhandled RuntimeException in ChargeService.process()")
    raise HTTPException(status_code=500, detail="Unhandled runtime exception")

    