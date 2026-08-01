import { Server } from 'socket.io'

function getIO(): Server | null {
  return (global as unknown as { io?: Server }).io ?? null
}

export function emitToRoom(room: string, event: string, data: unknown) {
  const io = getIO()
  if (io) io.to(room).emit(event, data)
}

export function emitToStaff(cafeId: string, event: string, data: unknown) {
  emitToRoom(`cafe:${cafeId}`, event, data)
}

export function emitToTable(tableId: string, event: string, data: unknown) {
  emitToRoom(`table:${tableId}`, event, data)
}

export function emitToCustomer(userId: string, event: string, data: unknown) {
  emitToRoom(`customer:${userId}`, event, data)
}

export function emitToGuest(guestSessionId: string, event: string, data: unknown) {
  emitToRoom(`guest:${guestSessionId}`, event, data)
}
