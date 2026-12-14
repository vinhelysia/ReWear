import axios, { type AxiosInstance } from "axios";
import { sessionSchema, type SessionService } from "../features/auth/session";

export function httpSession(client: AxiosInstance): SessionService {
  return {
    async current(signal) {
      try {
        const response = await client.get<unknown>("/auth/me", { signal });
        return sessionSchema.parse(response.data);
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 401) return null;
        throw error;
      }
    },
  };
}
