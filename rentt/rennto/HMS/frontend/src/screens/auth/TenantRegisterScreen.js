import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import BASE_URL from "@/src/config/Api";
import { useLanguage } from "../../utils/LanguageContext";
import {
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import COLORS from "@/src/theme/colors";

const WHITE = COLORS.WHITE;
const NAVY = COLORS.PRIMARY;

export default function TenantRegisterScreen({ navigation }) {
  const { t } = useLanguage();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  
  const [showOTPField, setShowOTPField] = useState(false);
  const [otp, setOtp] = useState("");
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState({});

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 700,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  /* ---------------- HELPERS & VALIDATION ---------------- */

  const removeEmojis = (text) =>
    text.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "");

  const validateName = (name) => {
    const regex = /^[A-Za-z ]{3,30}$/;
    return regex.test(name) && name.trim().length >= 3;
  };

  const validatePhone = (phone) => /^[6-9][0-9]{9}$/.test(phone);

  const validateEmail = (email) => {
    const regex = /^[a-z0-9._%+-]+@gmail\.com$/;
    return regex.test(email) && !email.includes("..") && !email.startsWith(".") && !/\s/.test(email);
  };

  const validatePassword = (password) =>
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_+])[A-Za-z\d@$!%*?&#^()_+]{8,}$/.test(password);

  /* OTP LOGIC */
  const handleGetOTP = async () => {
    if (!validatePhone(phone)) {
      setErrors((prev) => ({ ...prev, phone: "Enter valid 10-digit number to get OTP" }));
      return;
    }
    
    setErrors((prev) => ({ ...prev, phone: "" }));
    
    try {
      const response = await fetch(`${BASE_URL}/api/send-otp/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mobile: phone }),
      });
      const data = await response.json();
      
      if (response.ok) {
        setShowOTPField(true);
        Alert.alert("OTP Sent", "An OTP has been sent to your mobile number.");
      } else {
        Alert.alert("Error", data.error || "Failed to send OTP. Please try again.");
      }
    } catch (error) {
      console.error("OTP Send Error:", error);
      Alert.alert("Error", "Server not reachable. Please check your connection.");
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp.trim()) {
      setErrors((prev) => ({ ...prev, otp: "Please enter the OTP" }));
      return;
    }

    try {
      const response = await fetch(`${BASE_URL}/api/verify-otp/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mobile: phone, otp: otp }),
      });
      const data = await response.json();

      if (response.ok) {
        setIsPhoneVerified(true);
        setShowOTPField(false);
        setErrors((prev) => ({ ...prev, otp: "" }));
      } else {
        setErrors((prev) => ({ ...prev, otp: data.error || "Invalid OTP. Please try again." }));
      }
    } catch (error) {
      console.error("OTP Verify Error:", error);
      Alert.alert("Error", "Server not reachable. Please check your connection.");
    }
  };

  /* SUBMIT HANDLER */
  const handleRegister = async () => {
    let e = {};
    if (!name.trim() || !validateName(name)) e.name = t("name_error") || "Name must be 3-30 letters only";
    if (!email.trim() || !validateEmail(email)) e.email = t("email_error") || "Enter valid gmail (ex: name@gmail.com)";
    if (!phone || !validatePhone(phone)) e.phone = t("phone_error") || "Phone must start with 6-9 and be 10 digits";
    if (!isPhoneVerified) e.phone = "Mobile number must be verified";
    if (!validatePassword(password)) e.password = t("password_format_error") || "Password must contain uppercase, lowercase, number & special character";
    if (password !== confirmPassword) e.confirmPassword = t("password_mismatch") || "Passwords do not match";

    setErrors(e);
    if (Object.keys(e).length > 0) return;

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("password", password);

      const response = await fetch(`${BASE_URL}/api/tenent/`, {
        method: "POST",
        body: formData,
      });

      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        data = { message: responseText };
      }

      if (response.status === 201 || response.status === 200) {
        Alert.alert(t("success") || "Success", t("registration_success") || "Registration Successful!");
        navigation.navigate("TenantLoginScreen");
      } else {
        console.log("Registration Error:", data);
        Alert.alert(t("error") || "Error", data.errors ? JSON.stringify(data.errors) : (data.message || t("registration_failed") || "Registration failed"));
      }
    } catch (error) {
      console.error("Network Error:", error);
      Alert.alert(t("error") || "Error", t("server_error") || "Server not reachable. Please check your connection.");
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <LinearGradient colors={[WHITE, WHITE]} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.outerContainer} keyboardShouldPersistTaps="handled">
          <Animated.View style={[styles.card, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
            <Text style={styles.title}>{t("register_title") || "Create Account"}</Text>

            {/* NAME */}
            <View style={styles.inputWrapper}>
              <Ionicons name="person-outline" size={20} color={NAVY} />
              <TextInput
                style={styles.input}
                placeholder={t("full_name") || "Full Name"}
                maxLength={30}
                value={name}
                onChangeText={(text) => {
                  const clean = removeEmojis(text).replace(/[^A-Za-z ]/g, "");
                  setName(clean);
                  setErrors((prev) => ({ ...prev, name: validateName(clean) ? "" : t("name_char_error") || "Name must be 3 Chars" }));
                }}
              />
            </View>
            {errors.name && <Text style={styles.error}>{errors.name}</Text>}

            {/* EMAIL */}
            <View style={styles.inputWrapper}>
              <Ionicons name="mail-outline" size={20} color={NAVY} />
              <TextInput
                style={styles.input}
                placeholder={t("email_placeholder") || "Email"}
                keyboardType="email-address"
                value={email}
                onChangeText={(text) => {
                  const clean = removeEmojis(text).replace(/\s/g, "").toLowerCase();
                  setEmail(clean);
                  setErrors((prev) => ({ ...prev, email: validateEmail(clean) ? "" : t("email_error") || "Enter valid email" }));
                }}
              />
            </View>
            {errors.email && <Text style={styles.error}>{errors.email}</Text>}

            {/* PHONE */}
            <View style={styles.inputWrapper}>
              <Ionicons name="call-outline" size={20} color={NAVY} />
              <TextInput
                style={styles.input}
                placeholder={t("phone_number") || "Phone"}
                keyboardType="numeric"
                maxLength={10}
                editable={!isPhoneVerified}
                value={phone}
                onChangeText={(text) => {
                  const clean = text.replace(/[^0-9]/g, "");
                  setPhone(clean);
                  setErrors((prev) => ({ ...prev, phone: validatePhone(clean) ? "" : t("phone_error") || "Invalid Number" }));
                }}
              />
              {isPhoneVerified ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="checkmark-circle" size={20} color="green" />
                  <Text style={{ color: 'green', fontWeight: 'bold', marginLeft: 4 }}>Verified</Text>
                </View>
              ) : (
                validatePhone(phone) && !showOTPField && (
                  <TouchableOpacity onPress={handleGetOTP} style={{ backgroundColor: NAVY, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 }}>
                    <Text style={{ color: WHITE, fontWeight: 'bold', fontSize: 12 }}>Get OTP</Text>
                  </TouchableOpacity>
                )
              )}
            </View>
            {errors.phone && <Text style={styles.error}>{errors.phone}</Text>}

            {/* OTP INPUT */}
            {showOTPField && !isPhoneVerified && (
              <View>
                <View style={[styles.inputWrapper, { borderColor: NAVY, borderWidth: 1 }]}>
                  <Ionicons name="keypad-outline" size={20} color={NAVY} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter OTP"
                    keyboardType="numeric"
                    maxLength={6}
                    value={otp}
                    onChangeText={setOtp}
                  />
                  <TouchableOpacity onPress={handleVerifyOTP} style={{ backgroundColor: 'green', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 }}>
                    <Text style={{ color: WHITE, fontWeight: 'bold', fontSize: 12 }}>Verify</Text>
                  </TouchableOpacity>
                </View>
                {errors.otp && <Text style={styles.error}>{errors.otp}</Text>}
              </View>
            )}


            {/* PASSWORD */}
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={20} color={NAVY} />
              <TextInput
                style={styles.input}
                placeholder={t("password_placeholder") || "Password"}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={(text) => {
                  const clean = removeEmojis(text);
                  setPassword(clean);
                  setErrors((prev) => ({ ...prev, password: validatePassword(clean) ? "" : t("weak_password") || "Weak Password" }));
                }}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Ionicons name={showPassword ? "eye-outline" : "eye-off-outline"} size={20} color={NAVY} />
              </TouchableOpacity>
            </View>
            {errors.password && <Text style={styles.error}>{errors.password}</Text>}

            {/* CONFIRM PASSWORD */}
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={20} color={NAVY} />
              <TextInput
                style={styles.input}
                placeholder={t("confirm_password") || "Confirm Password"}
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={(text) => {
                  const clean = removeEmojis(text);
                  setConfirmPassword(clean);
                  setErrors((prev) => ({ ...prev, confirmPassword: clean === password ? "" : t("password_mismatch") || "Passwords mismatch" }));
                }}
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                <Ionicons name={showConfirmPassword ? "eye-outline" : "eye-off-outline"} size={20} color={NAVY} />
              </TouchableOpacity>
            </View>
            {errors.confirmPassword && <Text style={styles.error}>{errors.confirmPassword}</Text>}

            <TouchableOpacity onPress={handleRegister}>
              <LinearGradient colors={[NAVY, COLORS.PRIMARY_LIGHT]} style={styles.button}>
                <Text style={styles.buttonText}>{t("register_title") || "Register"}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  outerContainer: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: { backgroundColor: WHITE, borderRadius: 30, padding: 25, elevation: 15 },
  title: { fontSize: 26, fontWeight: "700", textAlign: "center", marginBottom: 25, color: NAVY },
  inputWrapper: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.CARD, borderRadius: 18, paddingHorizontal: 15, marginVertical: 8 },
  input: { flex: 1, padding: 12 },
  uploadButton: { flexDirection: "row", justifyContent: "center", padding: 14, borderRadius: 18, backgroundColor: COLORS.BLUE_LIGHT, marginTop: 10 },
  uploadText: { marginLeft: 10, fontWeight: "600", color: NAVY },
  button: { padding: 18, borderRadius: 22, alignItems: "center", marginTop: 25 },
  buttonText: { color: WHITE, fontSize: 17, fontWeight: "bold" },
  error: { color: "red", fontSize: 12, marginLeft: 8 },
});