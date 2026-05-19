import React, { useContext } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import OwnerHomeScreen from "../screens/owner/OwnerHomeScreen";
import OwnerIssuesScreen from "../screens/owner/OwnerIssuesScreen";
import OwnerPaymentScreen from "../screens/owner/OwnerPaymentScreen";
import OwnerProfileScreen from "../screens/owner/OwnerProfileScreen";
import { BookingContext } from "../context/BookingContext";
import { useLanguage } from "../utils/LanguageContext";

import COLORS from "../theme/colors";

const Tab = createBottomTabNavigator();

export default function OwnerNavigation({ route }) {
  const { t } = useLanguage();
  const { requests } = useContext(BookingContext);
  // Count pending requests for badge
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.PRIMARY,
        tabBarInactiveTintColor: "gray",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
          fontFamily: Platform.OS === "ios" ? "Helvetica" : "sans-serif",
        },
        tabBarStyle: {
          backgroundColor: "#ffffff",
          height: Platform.OS === "ios" ? 84 : 64,
          paddingBottom: Platform.OS === "ios" ? 24 : 10,
          paddingTop: 8,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -4 },
          elevation: 8,
          borderTopWidth: 1,
          borderTopColor: "#EEF2F6",
        },
        tabBarIcon: ({ color, size }) => {
          let iconName = "";
          if (route.name === "Home") iconName = "home";
          else if (route.name === "Payment") iconName = "card";
          else if (route.name === "Issues") iconName = "alert-circle";
          else if (route.name === "Profile") iconName = "person";

          // Add badge only for Issues tab
          // if (route.name === "Issues" && pendingCount > 0) {
          //   return (
          //     <View>
          //       <Ionicons name={iconName} size={size} color={color} />
          //       <View style={styles.badge}>
          //         <Text style={styles.badgeText}>{pendingCount}</Text>
          //       </View>
          //     </View>
          //   );
          // }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={OwnerHomeScreen}
        initialParams={{ email: route.params?.email }}
        options={{ tabBarLabel: t('dashboard') }}
      />
      <Tab.Screen name="Issues" component={OwnerIssuesScreen} options={{ tabBarLabel: t('issues') }} />
      <Tab.Screen name="Payment" component={OwnerPaymentScreen} options={{ tabBarLabel: t('payments') }} />
      <Tab.Screen name="Profile" component={OwnerProfileScreen} options={{ tabBarLabel: t('edit_profile') }} />

    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    right: -6,
    top: -3,
    backgroundColor: "red",
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
  },
});
