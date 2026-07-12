from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    environment: str = "development"
    debug: bool = False
    database_url: str

    # Auth configs
    secret_key: str
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    google_client_id: str | None = None

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
