import asyncio
import os

from sqlalchemy import select

from app.core.security import hash_password
from app.database import async_session
from app.models.user import User


def get_fixed_users() -> list[dict]:
    admin_email = os.getenv("ADMIN_LOGIN_EMAIL")
    admin_password = os.getenv("ADMIN_LOGIN_PASSWORD")
    user_email = os.getenv("USER_LOGIN_EMAIL")
    user_password = os.getenv("USER_LOGIN_PASSWORD")

    missing = [
        name for name, value in [
            ("ADMIN_LOGIN_EMAIL", admin_email),
            ("ADMIN_LOGIN_PASSWORD", admin_password),
            ("USER_LOGIN_EMAIL", user_email),
            ("USER_LOGIN_PASSWORD", user_password),
        ] if not value
    ]
    if missing:
        raise RuntimeError(f"Missing required env vars: {', '.join(missing)}")

    return [
        {
            "email": admin_email,
            "password": admin_password,
            "full_name": "AI Legal Guru Admin",
            "is_admin": True,
        },
        {
            "email": user_email,
            "password": user_password,
            "full_name": "AI Legal Guru User",
            "is_admin": False,
        },
    ]


async def upsert_user(user_data: dict) -> None:
    async with async_session() as session:
        result = await session.execute(select(User).where(User.email == user_data["email"]))
        user = result.scalar_one_or_none()

        if user:
            user.full_name = user_data["full_name"]
            user.hashed_password = hash_password(user_data["password"])
            user.is_admin = user_data["is_admin"]
            user.is_active = True
            action = "updated"
        else:
            user = User(
                email=user_data["email"],
                hashed_password=hash_password(user_data["password"]),
                full_name=user_data["full_name"],
                is_admin=user_data["is_admin"],
                is_active=True,
            )
            session.add(user)
            action = "created"

        await session.commit()
        role = "admin" if user_data["is_admin"] else "user"
        print(f"{action}: {user_data['email']} ({role})")


async def main() -> None:
    fixed_users = get_fixed_users()
    for user_data in fixed_users:
        await upsert_user(user_data)

    print("\nLogin credentials")
    for user_data in fixed_users:
        role = "admin" if user_data["is_admin"] else "user"
        print(f"- {role}: {user_data['email']} / {user_data['password']}")


if __name__ == "__main__":
    asyncio.run(main())
