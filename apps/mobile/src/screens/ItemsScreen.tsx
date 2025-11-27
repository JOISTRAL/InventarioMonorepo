// src/screens/ItemsScreen.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  Alert,
} from 'react-native';
import {
  listItems,
  type Item,
  updateItem,
  deleteItem,
  requestDeleteItem,
  setItemEncargado,
} from '../lib/items';
import { getCurrentUser, type UserInfo } from '../lib/auth';
import { listLocations, type Location } from '../lib/locations';
import { listUsers, type UserRow } from '../lib/users';

const STATUS_OPTIONS: Array<Item['status']> = [
  'LIBRE',
  'EN_USO',
  'REPARACION',
  'BAJA',
];

export default function ItemsScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);

  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  async function loadItems(options?: { silent?: boolean }) {
    if (!options?.silent) setLoading(true);
    setError(null);

    try {
      const data = await listItems();
      setItems(data);
    } catch (e: any) {
      console.warn('[ItemsScreen] error cargando items', e);
      setError(e?.message ?? 'No se pudo cargar el inventario.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadMeta() {
    try {
      const [locs, usrs] = await Promise.all([
        listLocations(),
        listUsers(),
      ]);
      setLocations(locs);
      setUsers(usrs);
    } catch (e) {
      console.warn('[ItemsScreen] error cargando locations/users', e);
    }
  }

  useEffect(() => {
    loadItems();
    getCurrentUser().then(setCurrentUser).catch(() => setCurrentUser(null));
    loadMeta();
  }, []);

  function humanStatus(item: Partial<Item>): string {
    if (!item.status) return 'Sin estado';
    switch (item.status) {
      case 'LIBRE':
        return 'Libre';
      case 'EN_USO':
        return 'En uso';
      case 'REPARACION':
        return 'En reparación';
      case 'BAJA':
        return 'De baja';
      default:
        return String(item.status);
    }
  }

  function isCurrentUserEncargado(item: Item): boolean {
    if (!currentUser || !item.encargado) return false;
    return item.encargado.id === currentUser.id;
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const base = items; // ✅ se muestran todos

    if (!term) return base;

    return base.filter((it) => {
      const name = it.name?.toLowerCase() ?? '';
      const barcode = it.barcode?.toLowerCase() ?? '';
      const loc = it.location?.name?.toLowerCase() ?? '';
      const encargado = it.encargado?.username?.toLowerCase() ?? '';
      return (
        name.includes(term) ||
        barcode.includes(term) ||
        loc.includes(term) ||
        encargado.includes(term)
      );
    });
  }, [items, q]);

  function openDetail(item: Item) {
    setSelectedItem(item);
    setModalVisible(true);
  }

  async function handleChangeStatus(newStatus: Item['status']) {
    if (!selectedItem) return;
    if (!newStatus) return;

    const isAdmin = currentUser?.role === 'ADMIN';
    const isEncargado = isCurrentUserEncargado(selectedItem);
    const canEdit = isAdmin || isEncargado;

    if (!canEdit) {
      Alert.alert(
        'Sin permisos',
        'Solo el administrador o el encargado pueden cambiar el estado.',
      );
      return;
    }

    try {
      setActionLoading(true);
      await updateItem(selectedItem.id, { status: newStatus });
      await loadItems({ silent: true });

      const updated = (await listItems()).find(
        (it) => it.id === selectedItem.id,
      );
      if (updated) setSelectedItem(updated);

      Alert.alert('Listo', 'Estado actualizado correctamente.');
    } catch (e: any) {
      console.warn('[ItemsScreen] error cambiando estado', e);
      Alert.alert(
        'Error',
        e?.message ?? 'No se pudo actualizar el estado.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleChangeLocation(locationId: string) {
    if (!selectedItem) return;

    const isAdmin = currentUser?.role === 'ADMIN';
    const isEncargado = isCurrentUserEncargado(selectedItem);
    const canEdit = isAdmin || isEncargado;

    if (!canEdit) {
      Alert.alert(
        'Sin permisos',
        'Solo el administrador o el encargado pueden cambiar la ubicación.',
      );
      return;
    }

    try {
      setActionLoading(true);
      await updateItem(selectedItem.id, { locationId });
      await loadItems({ silent: true });

      const updated = (await listItems()).find(
        (it) => it.id === selectedItem.id,
      );
      if (updated) setSelectedItem(updated);

      Alert.alert('Listo', 'Ubicación actualizada correctamente.');
    } catch (e: any) {
      console.warn('[ItemsScreen] error cambiando ubicación', e);
      Alert.alert(
        'Error',
        e?.message ?? 'No se pudo actualizar la ubicación.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleChangeEncargado(newUserId: string | null) {
    if (!selectedItem || !currentUser) return;
    const isAdmin = currentUser.role === 'ADMIN';
    if (!isAdmin) return; // solo admin

    const targetUser =
      newUserId === null
        ? null
        : users.find((u) => u.id === newUserId) ?? null;

    const label = targetUser ? targetUser.username : 'Sin encargado';

    Alert.alert(
      'Cambiar encargado',
      `¿Seguro que quieres establecer "${label}" como encargado de este ítem?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí',
          onPress: async () => {
            try {
              setActionLoading(true);
              await setItemEncargado(selectedItem.id, newUserId);
              await loadItems({ silent: true });

              const updated = (await listItems()).find(
                (it) => it.id === selectedItem.id,
              );
              if (updated) setSelectedItem(updated);

              Alert.alert('Listo', 'Encargado actualizado correctamente.');
            } catch (e: any) {
              console.warn('[ItemsScreen] error cambiando encargado', e);
              Alert.alert(
                'Error',
                e?.message ?? 'No se pudo actualizar el encargado.',
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  async function handleRequestDelete() {
    if (!selectedItem || !currentUser) return;
    const isAdmin = currentUser.role === 'ADMIN';
    const isEncargado = isCurrentUserEncargado(selectedItem);

    // Solicitud solo para encargado no admin
    if (isAdmin || !isEncargado) return;

    Alert.alert(
      'Solicitar eliminación',
      '¿Quieres enviar una solicitud para eliminar este ítem?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Enviar',
          onPress: async () => {
            try {
              setActionLoading(true);
              await requestDeleteItem(selectedItem.id);
              Alert.alert(
                'Solicitud enviada',
                'Tu solicitud de eliminación ha sido registrada.',
              );
            } catch (e: any) {
              console.warn('[ItemsScreen] error solicitando eliminación', e);
              Alert.alert(
                'Error',
                e?.message ??
                  'No se pudo enviar la solicitud de eliminación.',
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  async function handleDeleteDirect() {
    if (!selectedItem || !currentUser) return;
    const isAdmin = currentUser.role === 'ADMIN';
    if (!isAdmin) return;

    Alert.alert(
      'Eliminar ítem',
      'Esta acción no se puede deshacer. ¿Seguro que quieres eliminarlo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);
              await deleteItem(selectedItem.id);
              setModalVisible(false);
              setSelectedItem(null);
              await loadItems({ silent: true });
              Alert.alert('Listo', 'Ítem eliminado.');
            } catch (e: any) {
              console.warn('[ItemsScreen] error eliminando ítem', e);
              Alert.alert(
                'Error',
                e?.message ?? 'No se pudo eliminar el ítem.',
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  const renderItem = ({ item }: { item: Item }) => {
    const locationName = item.location?.name || 'Sin ubicación';
    const statusText = humanStatus(item);
    const encargadoName = item.encargado?.username || 'Sin encargado';

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => openDetail(item)}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemStatus}>{statusText}</Text>
        </View>

        <Text style={styles.itemSub}>Código: {item.barcode}</Text>
        <Text style={styles.itemSub}>Ubicación: {locationName}</Text>
        <Text style={styles.itemSub}>Encargado: {encargadoName}</Text>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.muted}>Cargando inventario…</Text>
      </View>
    );
  }

  const hasItems = filtered.length > 0;
  const isAdmin = currentUser?.role === 'ADMIN';
  const isEncargadoSel =
    selectedItem && isCurrentUserEncargado(selectedItem);
  const canEditSelected =
    selectedItem && (isAdmin || isEncargadoSel ? true : false);

  return (
    <View style={styles.container}>
      {/* Buscador */}
      <View style={styles.searchBox}>
        <TextInput
          placeholder="Buscar por nombre, código, ubicación o encargado…"
          placeholderTextColor="#999"
          value={q}
          onChangeText={setQ}
          style={styles.searchInput}
          autoCorrect={false}
        />
      </View>

      {/* Error global */}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.errorHint} onPress={() => loadItems()}>
            Toca aquí para reintentar
          </Text>
        </View>
      ) : null}

      {/* Lista */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={
          hasItems ? styles.listContent : [styles.listContent, { flex: 1 }]
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadItems({ silent: true });
            }}
          />
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.centered}>
              <Text style={styles.muted}>
                No hay ítems que coincidan con la búsqueda.
              </Text>
            </View>
          ) : null
        }
      />

      {/* Modal de detalle / acciones */}
      <Modal
        visible={modalVisible && !!selectedItem}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (actionLoading) return;
          setModalVisible(false);
          setSelectedItem(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {selectedItem && (
              <>
                <Text style={styles.modalTitle}>{selectedItem.name}</Text>
                <Text style={styles.modalSub}>
                  Código: {selectedItem.barcode}
                </Text>
                <Text style={styles.modalSub}>
                  Ubicación:{' '}
                  {selectedItem.location?.name || 'Sin ubicación'}
                </Text>
                <Text style={styles.modalSub}>
                  Estado: {humanStatus(selectedItem)}
                </Text>
                <Text style={styles.modalSub}>
                  Encargado:{' '}
                  {selectedItem.encargado?.username || 'Sin encargado'}
                </Text>

                {/* Cambio de estado (solo admin o encargado) */}
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>Estado</Text>
                </View>
                <View style={styles.rowWrap}>
                  {STATUS_OPTIONS.map((st) => {
                    const label = humanStatus({ status: st });
                    const isActive = selectedItem.status === st;
                    const disabled = !canEditSelected || actionLoading;
                    return (
                      <Pressable
                        key={st}
                        disabled={disabled}
                        onPress={() => handleChangeStatus(st)}
                        style={[
                          styles.chip,
                          isActive && styles.chipActive,
                          disabled && styles.chipDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            isActive && styles.chipTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Cambio de ubicación (solo admin o encargado) */}
                {locations.length > 0 && (
                  <>
                    <View style={styles.sectionTitleRow}>
                      <Text style={styles.sectionTitle}>Ubicación</Text>
                    </View>
                    <View style={styles.rowWrap}>
                      {locations.map((loc) => {
                        const isActive =
                          selectedItem.location?.id === loc.id;
                        const disabled = !canEditSelected || actionLoading;
                        return (
                          <Pressable
                            key={loc.id}
                            disabled={disabled}
                            onPress={() => handleChangeLocation(loc.id)}
                            style={[
                              styles.chip,
                              isActive && styles.chipActive,
                              disabled && styles.chipDisabled,
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                isActive && styles.chipTextActive,
                              ]}
                            >
                              {loc.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                {/* Cambio de encargado (solo admin) */}
                {isAdmin && (
                  <>
                    <View style={styles.sectionTitleRow}>
                      <Text style={styles.sectionTitle}>Encargado</Text>
                    </View>
                    <View style={styles.rowWrap}>
                      {/* Opción sin encargado */}
                      <Pressable
                        disabled={actionLoading}
                        onPress={() => handleChangeEncargado(null)}
                        style={[
                          styles.chip,
                          !selectedItem.encargado && styles.chipActive,
                          actionLoading && styles.chipDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            !selectedItem.encargado &&
                              styles.chipTextActive,
                          ]}
                        >
                          Sin encargado
                        </Text>
                      </Pressable>

                      {users.map((u) => {
                        const isActive =
                          selectedItem.encargado?.id === u.id;
                        return (
                          <Pressable
                            key={u.id}
                            disabled={actionLoading}
                            onPress={() => handleChangeEncargado(u.id)}
                            style={[
                              styles.chip,
                              isActive && styles.chipActive,
                              actionLoading && styles.chipDisabled,
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                isActive && styles.chipTextActive,
                              ]}
                            >
                              {u.username}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <View style={styles.modalButtons}>
                  {/* Solicitar eliminación (solo encargado no admin) */}
                  {!isAdmin && isEncargadoSel && (
                    <Pressable
                      style={[
                        styles.modalButton,
                        { backgroundColor: '#f97316' },
                      ]}
                      disabled={actionLoading}
                      onPress={handleRequestDelete}
                    >
                      <Text style={styles.modalButtonText}>
                        Solicitar eliminación
                      </Text>
                    </Pressable>
                  )}

                  {/* Eliminar directo (solo admin) */}
                  {isAdmin && (
                    <Pressable
                      style={[
                        styles.modalButton,
                        { backgroundColor: '#dc2626' },
                      ]}
                      disabled={actionLoading}
                      onPress={handleDeleteDirect}
                    >
                      <Text style={styles.modalButtonText}>
                        Eliminar ítem
                      </Text>
                    </Pressable>
                  )}

                  {/* Cerrar */}
                  <Pressable
                    style={[
                      styles.modalButton,
                      { backgroundColor: '#374151' },
                    ]}
                    disabled={actionLoading}
                    onPress={() => {
                      setModalVisible(false);
                      setSelectedItem(null);
                    }}
                  >
                    <Text style={styles.modalButtonText}>Cerrar</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050608' },
  centered: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#050608',
  },
  muted: { marginTop: 8, fontSize: 14, color: '#aaa' },
  searchBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#050608',
  },
  searchInput: {
    height: 40,
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: '#151820',
    color: '#fff',
    fontSize: 14,
  },
  errorBox: { paddingHorizontal: 16, paddingVertical: 8 },
  errorText: { color: '#ff6b6b', fontSize: 14 },
  errorHint: { marginTop: 4, color: '#4da3ff', fontSize: 13 },
  listContent: { paddingHorizontal: 12, paddingVertical: 8 },
  card: {
    marginBottom: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#151820',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
    paddingRight: 8,
  },
  itemStatus: { fontSize: 12, color: '#9ca3af', textAlign: 'right' },
  itemSub: { fontSize: 13, color: '#bbb' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: '#111827',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  modalSub: { fontSize: 14, color: '#d1d5db' },
  sectionTitleRow: {
    marginTop: 14,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e5e7eb',
  },
  rowWrap: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#4b5563',
  },
  chipActive: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1d4ed8',
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipText: { fontSize: 12, color: '#e5e7eb' },
  chipTextActive: { color: '#fff' },
  modalButtons: { marginTop: 16, gap: 8 },
  modalButton: {
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: { fontSize: 14, fontWeight: '500', color: '#fff' },
});
