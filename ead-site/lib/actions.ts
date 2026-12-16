"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, API_URL, TOKEN_COOKIE } from "./api";
import { SECURE_COOKIE } from "./api-url";

export type FormState = { error?: string; message?: string };

const value = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
};

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const result = await api<{ token: string }>("/auth/login", {
    method: "POST",
    body: { login: value(form, "login") ?? "", password: form.get("password") ?? "" },
  });
  if (!result.ok) return { error: result.error };

  (await cookies()).set(TOKEN_COOKIE, result.data.token, {
    httpOnly: true,
    secure: SECURE_COOKIE,
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  redirect("/cursos");
}

export async function logout() {
  (await cookies()).delete(TOKEN_COOKIE);
  redirect("/login");
}

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("password") !== form.get("confirm")) return { error: "As senhas não conferem." };
  if (!form.get("terms")) return { error: "É preciso aceitar o termo de uso." };

  const sex = value(form, "sex");
  const result = await api("/auth/signup", {
    method: "POST",
    body: {
      username: value(form, "username") ?? "",
      email: value(form, "email") ?? "",
      password: form.get("password") ?? "",
      name: value(form, "name") ?? "",
      address: value(form, "address") ?? "",
      district: value(form, "district") ?? "",
      city: value(form, "city") ?? "",
      cep: value(form, "cep") ?? "",
      referralSource: value(form, "referralSource") ?? "",
      courseId: Number(form.get("courseId")),
      sex: sex ? Number(sex) : undefined,
      cpf: value(form, "cpf"),
      phone: value(form, "phone"),
      cell: value(form, "cell"),
      addressNumber: value(form, "addressNumber"),
      complement: value(form, "complement"),
      store: value(form, "store"),
    },
  });
  if (!result.ok) {
    return { error: result.status === 409 ? `${result.field === "email" ? "E-mail" : "Usuário"} já está em uso.` : result.error };
  }
  return { message: "Cadastro efetuado! Você já pode entrar. O acesso ao curso é liberado pela nossa equipe." };
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const result = await api<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email: value(form, "email") ?? "" } });
  return result.ok ? { message: result.data.message } : { error: result.error };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("password") !== form.get("confirm")) return { error: "As senhas não conferem." };
  const result = await api<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: { token: form.get("token") ?? "", password: form.get("password") ?? "" },
  });
  return result.ok ? { message: result.data.message } : { error: result.error };
}

export async function requestEnrollment(form: FormData) {
  const courseId = Number(form.get("courseId"));
  const result = await api(`/courses/${courseId}/enrollment-request`, { method: "POST" });
  if (!result.ok) throw new Error(result.error);
  revalidatePath(`/cursos/${courseId}`);
}

export async function startAttempt(form: FormData) {
  const result = await api<{ attemptId: number }>(`/lessons/${Number(form.get("lessonId"))}/attempts`, { method: "POST" });
  if (!result.ok) throw new Error(result.error);
  redirect(`/tentativas/${result.data.attemptId}`);
}

export async function submitAttempt(_: FormState, form: FormData): Promise<FormState> {
  const attemptId = Number(form.get("attemptId"));
  const answers = [...form.entries()]
    .filter(([key]) => /^q\d+$/.test(key))
    .map(([key, answerId]) => ({ questionId: Number(key.slice(1)), answerId: Number(answerId) }));

  const result = await api(`/attempts/${attemptId}/submit`, { method: "POST", body: { answers } });
  // 409: já enviada (clique duplo); segue para o resultado.
  if (!result.ok && result.status !== 409) return { error: result.error };
  redirect(`/tentativas/${attemptId}/resultado`);
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const text = (key: string) => value(form, key) ?? null;
  const result = await api("/me", {
    method: "PATCH",
    body: {
      name: value(form, "name") ?? "",
      email: value(form, "email") ?? "",
      phone: text("phone"),
      cell: text("cell"),
      address: text("address"),
      addressNumber: text("addressNumber"),
      district: text("district"),
      city: text("city"),
      cep: text("cep"),
      complement: text("complement"),
    },
  });
  if (!result.ok) return { error: result.error };
  revalidatePath("/conta");
  return { message: "Dados atualizados." };
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function uploadPhoto(_: FormState, form: FormData): Promise<FormState> {
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Escolha uma imagem." };
  if (!PHOTO_TYPES.includes(file.type)) return { error: "Use uma imagem JPG, PNG ou WebP." };
  if (file.size > 2 * 1024 * 1024) return { error: "A imagem pode ter no máximo 2 MB." };

  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const res = await fetch(`${API_URL}/me/photo`, {
    method: "PUT",
    cache: "no-store",
    headers: { "content-type": file.type, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    return { error: res.status === 413 ? "A imagem pode ter no máximo 2 MB." : (json.error ?? "Não foi possível enviar a foto.") };
  }
  revalidatePath("/", "layout");
  return { message: "Foto atualizada." };
}

export async function removePhoto(): Promise<FormState> {
  const result = await api("/me/photo", { method: "DELETE" });
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { message: "Foto removida." };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("newPassword") !== form.get("confirm")) return { error: "As senhas não conferem." };
  const result = await api<{ message: string }>("/me/password", {
    method: "POST",
    body: { currentPassword: form.get("currentPassword") ?? "", newPassword: form.get("newPassword") ?? "" },
  });
  return result.ok ? { message: result.data.message } : { error: result.error };
}

export async function setTeamPassword(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("password") !== form.get("confirm")) return { error: "As senhas não conferem." };
  const id = Number(form.get("studentId"));
  const result = await api<{ message: string }>(`/me/team/students/${id}/password`, { method: "POST", body: { password: form.get("password") ?? "" } });
  return result.ok ? { message: result.data.message } : { error: result.error };
}

export async function createConversation(_: FormState, form: FormData): Promise<FormState> {
  const courseId = Number(form.get("courseId")) || null;
  const result = await api<{ id: number }>("/me/conversations", {
    method: "POST",
    body: { subject: value(form, "subject") ?? "", body: value(form, "body") ?? "", courseId },
  });
  if (!result.ok) return { error: result.error };
  revalidatePath("/mensagens", "layout");
  redirect(`/mensagens/${result.data.id}`);
}

export async function replyConversation(_: FormState, form: FormData): Promise<FormState> {
  const id = Number(form.get("conversationId"));
  const result = await api(`/me/conversations/${id}/messages`, { method: "POST", body: { body: value(form, "body") ?? "" } });
  if (!result.ok) return { error: result.error };
  revalidatePath("/mensagens", "layout");
  return {};
}
