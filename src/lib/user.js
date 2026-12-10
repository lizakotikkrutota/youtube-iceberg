import { createContext, useContext } from 'react';

// Текущий пользователь и выход — для страниц внутри приложения после входа
export const UserContext = createContext({ user: null, logout: () => {} });

export function useUser() {
  return useContext(UserContext);
}
