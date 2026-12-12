from typing import Literal

from pydantic import Field, ValidationError, ValidatorFunctionWrapHandler, field_validator
from pydantic_core import PydanticCustomError

from app.api.schemas.avatars import AvatarId
from app.api.schemas.base import DTO

Persona = Literal["captain", "candidate-a", "candidate-b", "candidate-c"]


# Select one of the predefined demo identities.
class SessionInput(DTO):
    persona: Persona


# Identify a user without exposing account credentials.
class User(DTO):
    userId: str
    nickname: str
    avatarId: str | None = Field(default=None, exclude_if=lambda avatar_id: avatar_id is None)


# Identify the current demo user and persona.
class SessionUser(User):
    persona: Persona


# Identify the current authenticated student.
class StudentSessionUser(User):
    kind: Literal["student"] = "student"
    isAdmin: bool = False


# Advertise the authentication mode the browser can use.
class AuthCapabilities(DTO):
    mode: Literal["off", "demo", "student"]


# Carry a student identifier and password for authentication.
class AuthCredentials(DTO):
    studentId: str = Field(min_length=4, max_length=32)
    password: str


class AvatarChoice(DTO):
    """Accept a choice from the bundled avatar catalog."""

    avatarId: AvatarId

    @field_validator("avatarId", mode="wrap")
    @classmethod
    def validate_avatar_id(cls, value: object, handler: ValidatorFunctionWrapHandler) -> AvatarId:
        """Return a short field error for a choice outside the catalog."""
        try:
            return handler(value)
        except ValidationError:
            raise PydanticCustomError("invalid_avatar_choice", "请选择图库中的头像") from None


class AuthRegistration(AuthCredentials, AvatarChoice):
    """Collect the credentials and avatar for a new account."""


# Prove knowledge of the current password and supply its replacement.
class ChangePassword(DTO):
    currentPassword: str
    password: str
