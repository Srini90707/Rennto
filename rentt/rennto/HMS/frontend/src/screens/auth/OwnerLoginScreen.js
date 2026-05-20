import BASE_URL from "@/src/config/Api";
import { Ionicons } from "@expo/vector-icons";
import { useState, useContext } from "react";
import { BookingContext } from "@/src/context/BookingContext";
import { useLanguage } from "../../utils/LanguageContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import COLORS from "../../theme/colors";
const WHITE = COLORS.WHITE;
const NAVY = COLORS.PRIMARY;
const LIGHT_PURPLE = COLORS.PRIMARY_LIGHT;

export default function OwnerLoginScreen({ navigation }) {

  const { setUserEmail } = useContext(BookingContext);
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  const PRIMARY = LIGHT_PURPLE;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const sanitize = (t) =>
    t.replace(/[\u{1F600}-\u{1F6FF}|\u{2600}-\u{27BF}]/gu, "");

  const validate = () => {
    const e = {};
    const em = email.trim();
    const pw = password.trim();

    if (!em) e.email = t("email_required");
    else if (!emailRegex.test(em)) e.email = t("invalid_email");

    if (!pw) e.password = t("password_required");
    else if (pw.length < 8) e.password = t("min_8_chars");

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const isValid = emailRegex.test(email.trim()) && password.trim().length >= 8;

  const navigateTo = (screen) => {
    navigation.navigate(screen);
  };

  // ✅ LOGIN FUNCTION
  const handleLogin = async () => {

    if (!validate()) return;

    try {

      const response = await fetch(`${BASE_URL}/api/verify/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });

      const data = await response.json();

      console.log("LOGIN RESPONSE:", data);

      if (response.ok) {
        await AsyncStorage.setItem("ownerEmail", email);
        setUserEmail(email); // ✅ Update BookingContext

        // ✅ Upsert into multi-account storage for account switcher
        try {
          const raw = await AsyncStorage.getItem('loggedInOwnerAccounts');
          let accounts = raw ? JSON.parse(raw) : [];
          const existingIndex = accounts.findIndex(a => a.email === email.trim());
          const accountData = {
            email: email.trim(),
            name: data.name || 'Owner',
            profileImage: null,
            lastLogin: new Date().toISOString(),
          };
          if (existingIndex >= 0) {
            accounts[existingIndex] = { ...accounts[existingIndex], ...accountData };
          } else {
            accounts.unshift(accountData);
          }
          await AsyncStorage.setItem('loggedInOwnerAccounts', JSON.stringify(accounts));
        } catch (e) {
          console.log('Account upsert error:', e);
        }

        alert(t("login_success"));

        navigation.navigate("OwnerNavigation", {
          email: email.trim(),
        });
      } else {
        if (data.status === "pending") {
          global.ownerEmail = email.trim();
          navigation.replace("WaitingScreen");
        } else {
          alert(data.error || t("login_failed"));
        }
      }

    } catch (error) {

      console.log("LOGIN ERROR:", error);
      alert(t("server_error"));

    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={NAVY} />

      <View style={styles.container}>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.innerContainer}
        >

          <View style={styles.card}>

            <View style={styles.iconContainer}>
              <Ionicons
                name="person-circle-outline"
                size={75}
                color={PRIMARY}
              />
            </View>

            <Text style={styles.title}>{t("owner_login")}</Text>
            <Text style={styles.subtitle}>
              {t("owner_subtitle")}
            </Text>

            {/* EMAIL */}
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={20} color={PRIMARY} />

              <TextInput
                placeholder={t("email_placeholder")}
                placeholderTextColor="#8A8F98"
                style={styles.input}
                value={email}
                onChangeText={(t) => setEmail(sanitize(t))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {errors.email && <Text style={styles.error}>{errors.email}</Text>}

            {/* PASSWORD */}
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={PRIMARY} />

              <TextInput
                placeholder={t("password_placeholder")}
                placeholderTextColor="#8A8F98"
                secureTextEntry={!showPassword}
                style={styles.input}
                value={password}
                onChangeText={(t) => setPassword(sanitize(t))}
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
              >
                <Ionicons
                  name={showPassword ? "eye-outline" : "eye-off-outline"}
                  size={22}
                  color={PRIMARY}
                />
              </TouchableOpacity>
            </View>

            {errors.password && (
              <Text style={styles.error}>{errors.password}</Text>
            )}

            {/* LOGIN BUTTON */}
            <TouchableOpacity
              style={[styles.button, !isValid && styles.buttonDisabled]}
              disabled={!isValid}
              onPress={handleLogin}
            >
              <Text style={styles.buttonText}>{t("login_title")}</Text>
            </TouchableOpacity>

            {/* FORGOT PASSWORD */}
            <TouchableOpacity
              style={styles.forgotContainer}
              onPress={() => navigateTo("ForgetPasswordScreen")}
            >
              <Text style={[styles.forgotText, { color: NAVY }]}>
                {t("forgot_password")}
              </Text>
            </TouchableOpacity>
            {/* REGISTER */}
            <View style={styles.bottomRow}>
              <Text style={styles.bottomText}>
                {t("dont_have_account")}
              </Text>

              <TouchableOpacity
                onPress={() => navigateTo("OwnerRegistrationScreen")}
              >
                <Text style={[styles.bottomLink, { color: NAVY }]}>
                  {t("register_now")}
                </Text>
              </TouchableOpacity>
            </View>

          </View>
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },

  innerContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 30,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },

  iconContainer: {
    alignItems: "center",
    marginBottom: 20,
  },

  title: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    color: "#0B1F3A",
  },

  subtitle: {
    textAlign: "center",
    color: COLORS.TEXT_SECONDARY,
    marginBottom: 30,
    marginTop: 6,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.CARD,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },

  input: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    fontSize: 16,
    color: COLORS.TEXT_PRIMARY,
  },

  error: {
    color: COLORS.ERROR,
    fontSize: 13,
    marginBottom: 10,
    marginLeft: 5,
  },

  button: {
    backgroundColor: NAVY,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  },

  forgotContainer: {
    alignItems: "center",
    marginTop: 15,
  },

  forgotText: {
    fontSize: 14,
    fontWeight: "500",
  },

  bottomRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 25,
  },

  bottomText: {
    color: COLORS.TEXT_SECONDARY,
  },

  registerText: {
    fontWeight: "bold",
  },
});