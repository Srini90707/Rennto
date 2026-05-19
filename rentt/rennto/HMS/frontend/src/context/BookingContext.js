import React, { createContext, useState, useEffect, useRef } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLanguage } from '../utils/LanguageContext';
import BASE_URL from "../config/Api";

export const BookingContext = createContext();

export const BookingProvider = ({ children }) => {
  const [requests, setRequests] = useState([]);
  const [userEmail, setUserEmail] = useState(null);
  const [seenIds, setSeenIds] = useState([]);
  const [clearedIds, setClearedIds] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const ws = useRef(null);

  // 1. Initial Data Load
  useEffect(() => {
    const loadData = async () => {
      try {
        const tenant = await AsyncStorage.getItem("tenantEmail");
        const owner = await AsyncStorage.getItem("ownerEmail");
        const storedSeen = await AsyncStorage.getItem("notificationSeenIds");
        const storedCleared = await AsyncStorage.getItem("notificationClearedIds");

        if (tenant || owner) setUserEmail(tenant || owner);
        if (storedSeen) setSeenIds(JSON.parse(storedSeen));
        if (storedCleared) setClearedIds(JSON.parse(storedCleared));
      } catch (e) {
        console.log("Error loading context data:", e);
      }
    };
    loadData();
  }, []);

  // 1.5. Fetch Initial Requests & Sync
  const fetchRequests = async () => {
    if (!userEmail) return;
    try {
      // We check owner_requests by default, if empty maybe check tenant
      // but usually the ownerEmail is stored for owners
      const isOwner = await AsyncStorage.getItem("ownerEmail");
      const endpoint = isOwner ? "owner_requests" : "tenant_notifications";
      
      const response = await fetch(`${BASE_URL}/api/${endpoint}/${encodeURIComponent(userEmail)}/`);
      const data = await response.json();
      if (Array.isArray(data)) {
        setRequests(data);
      }
    } catch (error) {
      console.log("Fetch Requests Error:", error);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [userEmail, refreshTrigger]);

  // NEW: Poling as backup to WebSocket for robust UI updates
  useEffect(() => {
    if (!userEmail) return;
    const interval = setInterval(() => {
      setRefreshTrigger((prev) => prev + 1);
    }, 10000); // 10 seconds
    return () => clearInterval(interval);
  }, [userEmail]);

  // 2. WebSocket Connection Management
  useEffect(() => {
    if (!userEmail) return;

    const wsUrl = BASE_URL.replace(/^http/, "ws") + `/ws/notifications/${userEmail}/`;
    const connectWS = () => {
      console.log("Connecting WebSocket:", wsUrl);
      ws.current = new WebSocket(wsUrl);

      ws.current.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          console.log("WS Data Received:", data);
          
          // Trigger a full refresh when any notification comes in
          setRefreshTrigger((prev) => prev + 1);

          // Show popup alert if message exists
          if (data.content?.message || data.message) {
            Alert.alert("New Notification", data.content?.message || data.message);
          }
          
        } catch (err) {
          console.log("WS Message Error:", err);
        }
      };

      ws.current.onclose = () => setTimeout(connectWS, 3000);
    };
    connectWS();
    return () => ws.current?.close();
  }, [userEmail]);

  // Handle Marking As Seen
  const markAllAsSeen = async () => {
    const newIds = requests.map((r) => r.id);
    const uniqueIds = Array.from(new Set([...seenIds, ...newIds]));
    setSeenIds(uniqueIds);
    try {
      await AsyncStorage.setItem("notificationSeenIds", JSON.stringify(uniqueIds));
    } catch (e) {
      console.log("Error saving seenIds:", e);
    }
  };

  // NEW: Handle Clearing (Hiding) All Notifications
  const clearAllNotifications = async () => {
    const newIds = requests.map((r) => r.id);
    const uniqueIds = Array.from(new Set([...clearedIds, ...newIds]));
    setClearedIds(uniqueIds);
    try {
      await AsyncStorage.setItem("notificationClearedIds", JSON.stringify(uniqueIds));
    } catch (e) {
      console.log("Error clearing notifications:", e);
    }
  };

  // Refined Pending Count
  const pendingCount = requests.filter((r) => {
    if (clearedIds.includes(r.id)) return false;
    
    const isUnseen = !seenIds.includes(r.id);
    const status = (r.status || "").toLowerCase();

    // 1. Join Request Logic
    if (r.type === "join_request" || !r.type) {
        const isOwnerTask = ["pending", "allotted"].includes(status);
        const isTenantAlert = ["accepted", "rejected"].includes(status);
        return isUnseen && (isOwnerTask || isTenantAlert);
    }

    // 2. Issue Logic
    if (r.type === "issue") {
        // Owner sees new/unseen issues
        // Tenant sees resolved issues
        return isUnseen;
    }

    // 3. Payment Logic
    if (r.type === "payment") {
        // Owner sees pending payments
        // Tenant sees successful/failed payments
        return isUnseen;
    }

    return isUnseen;
  }).length;

  return (
    <BookingContext.Provider
      value={{
        requests,
        setRequests,
        pendingCount,
        userEmail,
        setUserEmail,
        refreshTrigger,
        setRefreshTrigger,
        markAllAsSeen,
        clearAllNotifications,
        clearedIds,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
};