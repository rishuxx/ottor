from functools import lru_cache

from langchain_core.runnables import RunnableLambda
from langchain_groq import ChatGroq
from langchain_ollama import ChatOllama
from langchain_openai import ChatOpenAI

from backend import config
from backend.observability.logging import log_event
from backend.observability.metrics import record_fallback


def get_openrouter(model: str = None, timeout: int = 60, max_retries: int = 1):
    return ChatOpenAI(
        model=model or config.OPENROUTER_MODEL,
        api_key=config.OPENROUTER_API_KEY,
        base_url=config.OPENROUTER_BASE_URL,
        temperature=0,
        timeout=timeout,
        max_retries=max_retries,
    )


def get_gemini(model: str = None, timeout: int = 60, max_retries: int = 1):
    return ChatOpenAI(
        model=model or config.GEMINI_MODEL,
        api_key=config.GEMINI_API_KEY,
        base_url=config.GEMINI_BASE_URL,
        temperature=0,
        timeout=timeout,
        max_retries=max_retries,
    )


def get_groq(model: str = None, timeout: int = 60, max_retries: int = 1):
    return ChatGroq(
        model=model or config.GROQ_MODEL,
        api_key=config.GROQ_API_KEY,
        temperature=0,
        timeout=timeout,
        max_retries=max_retries,
    )


def get_ollama():
    return ChatOllama(
        model=config.OLLAMA_MODEL,
        base_url=config.OLLAMA_BASE_URL,
        temperature=0,
    )


def _log_fallback(model_name: str):
    def _inner(value):
        record_fallback(model_name)
        log_event("llm fallback used", model=model_name)
        return value
    return RunnableLambda(_inner)


@lru_cache
def get_structured_llm(schema):
    """
    Multi-provider automatic failover pipeline:
    1. OpenRouter (if OPENROUTER_API_KEY set)
    2. Google Gemini (if GEMINI_API_KEY set)
    3. Groq models (if GROQ_API_KEY set)
    4. Local Ollama fallback
    Switches automatically on key expiry (401/403), credit exhaustion (402),
    payload/TPM limits (413/429), or transient errors.
    """
    chain_candidates = []

    def add_candidate(name: str, runnable):
        if not chain_candidates:
            chain_candidates.append(runnable)
        else:
            chain_candidates.append(_log_fallback(name) | runnable)

    if config.OPENROUTER_API_KEY:
        add_candidate(
            config.OPENROUTER_MODEL,
            get_openrouter().with_structured_output(schema, method="function_calling"),
        )
        add_candidate(
            f"{config.OPENROUTER_MODEL}_json",
            get_openrouter().with_structured_output(schema, method="json_mode"),
        )

    if config.GEMINI_API_KEY:
        add_candidate(
            config.GEMINI_MODEL,
            get_gemini().with_structured_output(schema, method="function_calling"),
        )
        add_candidate(
            f"{config.GEMINI_MODEL}_json",
            get_gemini().with_structured_output(schema, method="json_mode"),
        )

    if config.GROQ_API_KEY:
        add_candidate(
            config.GROQ_MODEL,
            get_groq().with_structured_output(schema, method="function_calling"),
        )
        add_candidate(
            "openai/gpt-oss-120b",
            get_groq(model="openai/gpt-oss-120b", timeout=90).with_structured_output(schema, method="function_calling"),
        )
        add_candidate(
            "llama-3.1-8b-instant",
            get_groq(model="llama-3.1-8b-instant").with_structured_output(schema, method="function_calling"),
        )
        add_candidate(
            f"{config.GROQ_MODEL}_json",
            get_groq().with_structured_output(schema, method="json_mode"),
        )

    add_candidate(
        config.OLLAMA_MODEL,
        get_ollama().with_structured_output(schema),
    )

    primary, *rest = chain_candidates
    return primary.with_fallbacks(rest)
