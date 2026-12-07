import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { roomsApi } from "../api/roomsApi";
import { AuthContext } from "./AuthContext";
import { SocketContext } from "./SocketContext";

export const RoomContext = createContext(null);

export const RoomProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchRooms = useCallback(
    async (params = {}) => {
      if (!user) return [];
      setLoading(true);
      setError("");
      try {
        const { data } = await roomsApi.list(params);
        setRooms(data);
        return data;
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load rooms");
        return [];
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!user) {
      setRooms([]);
      setLoading(false);
      setError("");
      return;
    }
    fetchRooms();
  }, [user, fetchRooms]);

  useEffect(() => {
    if (!socket || !user) return;
    const uid = user.id || user._id;

    const onCreated = (room) => {
      setRooms((prev) =>
        prev.some((r) => r._id === room._id) ? prev : [room, ...prev]
      );
    };
    const onUpdated = (payload) => {
      setRooms((prev) =>
        prev.map((r) =>
          r._id === payload.roomId ? { ...r, ...payload } : r
        )
      );
    };
    const onMemberJoined = ({ roomId }) => {
      setRooms((prev) =>
        prev.map((r) =>
          r._id === roomId ? { ...r, memberCount: (r.memberCount || 1) + 1 } : r
        )
      );
    };
    const onMemberRemoved = ({ roomId, userId }) => {
      if (userId === uid) {
        setRooms((prev) => prev.filter((r) => r._id !== roomId));
      } else {
        setRooms((prev) =>
          prev.map((r) =>
            r._id === roomId
              ? { ...r, memberCount: Math.max(1, (r.memberCount || 1) - 1) }
              : r
          )
        );
      }
    };
    const onDeleted = ({ roomId }) => {
      setRooms((prev) => prev.filter((r) => r._id !== roomId));
    };

    socket.on("room:created", onCreated);
    socket.on("room:updated", onUpdated);
    socket.on("room:member_joined", onMemberJoined);
    socket.on("room:member_removed", onMemberRemoved);
    socket.on("room:deleted", onDeleted);

    return () => {
      socket.off("room:created", onCreated);
      socket.off("room:updated", onUpdated);
      socket.off("room:member_joined", onMemberJoined);
      socket.off("room:member_removed", onMemberRemoved);
      socket.off("room:deleted", onDeleted);
    };
  }, [socket, user]);

  return (
    <RoomContext.Provider
      value={{
        rooms,
        setRooms,
        loading,
        error,
        fetchRooms,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
};
