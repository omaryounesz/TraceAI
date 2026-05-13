from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql://traceai:traceai@localhost:5432/traceai"
    secret_key: str = "change-me-in-production-use-openssl-rand-hex-32"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7
    openai_api_key: str = ""
    # Free local LLM (https://ollama.com): used automatically when OPENAI_API_KEY is empty.
    ollama_auto: bool = True
    ollama_host: str = "http://127.0.0.1:11434"
    ollama_model: str = "llama3.2"
    # Smaller = faster local replies (Ollama only). OpenAI path still uses its own cap.
    ollama_max_tokens: int = 1400
    ollama_code_chars: int = 32000
    ollama_error_chars: int = 8000
    ollama_timeout_seconds: float = 240.0
    github_token: str = ""
    cors_origins: str = "http://localhost:3000"


settings = Settings()
