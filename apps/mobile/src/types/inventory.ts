export type Role = 'ADMIN' | 'OPERADOR';

export type ItemStatus = 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';

export type MoveType = 'IN' | 'OUT' | 'ADJUST' | 'DELETE_ITEM';

export type Location = {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type UserLite = {
  id: string;
  username: string;
  role?: Role;
};

export type Item = {
  id: string;
  name: string;
  barcode: string;      // único (tu “sku” real)
  hasStock: boolean;
  quantity: number;     // si hasStock=false, por lógica 1
  inUse?: boolean | null;

  locationId: string;
  location?: Location | null;

  status: ItemStatus;

  encargadoId?: string | null;
  encargado?: UserLite | null;

  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Movement = {
  id: string;
  item?: Item | null;
  itemId?: string | null;
  itemName?: string | null;
  itemBarcode?: string | null;
  type: MoveType;
  qty: number;
  note?: string | null;
  user?: UserLite | null;
  userId?: string | null;
  createdAt: string;
};
