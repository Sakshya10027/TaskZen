import axiosClient from "./axiosClient";

export const roomsApi = {
  list: (params = {}) => axiosClient.get("/rooms", { params }),
  create: (payload) => axiosClient.post("/rooms", payload),
  get: (roomId) => axiosClient.get(`/rooms/${roomId}`),
  update: (roomId, payload) => axiosClient.put(`/rooms/${roomId}`, payload),
  remove: (roomId) => axiosClient.delete(`/rooms/${roomId}`),
  join: (code) => axiosClient.post("/rooms/join", { code }),
  leave: (roomId) => axiosClient.post(`/rooms/${roomId}/leave`),
  regenerateCode: (roomId) =>
    axiosClient.post(`/rooms/${roomId}/regenerate-code`),
  updateInviteSettings: (roomId, payload) =>
    axiosClient.put(`/rooms/${roomId}/invite-settings`, payload),
  getMembers: (roomId) => axiosClient.get(`/rooms/${roomId}/members`),
  removeMember: (roomId, userId) =>
    axiosClient.delete(`/rooms/${roomId}/members/${userId}`),
  listTasks: (roomId, params = {}) =>
    axiosClient.get(`/rooms/${roomId}/tasks`, { params }),
  listMyTasks: (roomId, params = {}) =>
    axiosClient.get(`/rooms/${roomId}/my-tasks`, { params }),
  createTask: (roomId, payload) =>
    axiosClient.post(`/rooms/${roomId}/tasks`, payload),
  getTask: (roomId, taskId) =>
    axiosClient.get(`/rooms/${roomId}/tasks/${taskId}`),
  updateTask: (roomId, taskId, payload) =>
    axiosClient.put(`/rooms/${roomId}/tasks/${taskId}`, payload),
  deleteTask: (roomId, taskId) =>
    axiosClient.delete(`/rooms/${roomId}/tasks/${taskId}`),
};
