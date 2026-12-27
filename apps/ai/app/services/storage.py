"""S3 / MinIO client for fetching uploaded documents."""

from __future__ import annotations

import logging
from functools import lru_cache

import boto3
from botocore.client import Config

from ..config import get_settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_s3_client():
    s = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=s.S3_ENDPOINT,
        region_name=s.S3_REGION,
        aws_access_key_id=s.S3_ACCESS_KEY,
        aws_secret_access_key=s.S3_SECRET_KEY,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path" if s.S3_FORCE_PATH_STYLE else "auto"},
        ),
    )


def fetch_object_bytes(storage_key: str) -> bytes:
    s = get_settings()
    client = get_s3_client()
    logger.info("fetching s3 object", extra={"key": storage_key, "bucket": s.S3_BUCKET})
    resp = client.get_object(Bucket=s.S3_BUCKET, Key=storage_key)
    return resp["Body"].read()
