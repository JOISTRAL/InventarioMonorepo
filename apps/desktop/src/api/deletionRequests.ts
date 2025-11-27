import { getUser } from './api';
import { api, q } from './http';
import type { DeletionRequest, DeletionRequestStatus } from './types';
// aquí NO importes getUser, ya está definido en este mismo archivo normalmente

// Listar solicitudes (puedes dejar status opcional si luego lo usas en el backend)
export const listDeletionRequests = (status?: DeletionRequestStatus) =>
  api<DeletionRequest[]>(`/admin/delete-requests${q({ status })}`);

// Crear solicitud de eliminación (OPERADOR / ADMIN)
export const requestDeletion = (itemId: string, reason?: string) => {
  const u = getUser(); // <- ya lo tienes en este archivo
  return api<DeletionRequest>(`/items/${itemId}/delete-request`, {
    method: 'POST',
    body: JSON.stringify({
      reason,
      // guardamos directamente el username en requestedBy
      userId: u?.username ?? 'anonymous',
    }),
  });
};

// Resolver (aprobar o rechazar) desde el panel de admin
export const resolveDeletionRequest = (id: string, approve: boolean) =>
  api<DeletionRequest>(
    `/admin/delete-requests/${id}/${approve ? 'approve' : 'reject'}`,
    { method: 'POST' },
  );
