from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    groq_api_key: str
    groq_model: str = "llama-3.1-8b-instant"
    database_url: str = "sqlite:///./chat.db"

    class Config:
        env_file = ".env"


settings = Settings()