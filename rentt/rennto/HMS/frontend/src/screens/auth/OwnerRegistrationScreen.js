import BASE_URL from "@/src/config/Api";
import COLORS from "@/src/theme/colors";
import { FontAwesome, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import * as DocumentPicker from "expo-document-picker";
import * as Location from "expo-location";
import { useLanguage } from "../../utils/LanguageContext";
// import { useRouter } from "expo-router";
import { useNavigation } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  UIManager,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const NAVY = COLORS.PRIMARY;
const LIGHT_PURPLE = COLORS.PRIMARY_LIGHT;
const WHITE = COLORS.WHITE;
const GRAY = COLORS.TEXT_SECONDARY;
const LIGHT_GRAY = COLORS.CARD;
const DOT_INACTIVE = COLORS.DIVIDER;
let MapView, Marker, PROVIDER_GOOGLE;
try {
  if (Platform.OS !== "web") {
    const RNMaps = require("react-native-maps");
    MapView = RNMaps.default;
    Marker = RNMaps.Marker;
    PROVIDER_GOOGLE = RNMaps.PROVIDER_GOOGLE;
  } else {
    MapView = View;
    Marker = function Marker() {
      return null;
    };
    PROVIDER_GOOGLE = undefined;
  }
} catch (_e) {
  MapView = View;
  Marker = function Marker() {
    return null;
  };
  PROVIDER_GOOGLE = undefined;
}

const INDIAN_BANKS = [
  "State Bank of India ",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
  "Bank of Baroda",
  "Canara Bank",
  "Union Bank of India",
  "IDFC FIRST Bank",
  "Yes Bank",
  "IndusInd Bank",
  "Federal Bank",
  "South Indian Bank",
  "Bank of India",
  "Central Bank of India",
  "Indian Overseas Bank",
  "UCO Bank",
  "Other",
];

// Enable LayoutAnimation for Android (skip on Fabric/new arch where it's a no-op)
if (
  Platform.OS === "android" &&
  !global.nativeFabricUIManager &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function OwnerCommercialSection() {
  const { t } = useLanguage();
  const [screen, setScreen] = useState("register");
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [customFacilities, setCustomFacilities] = useState([]);
  const [newFacilityText, setNewFacilityText] = useState("");
  const [selectedFacilities, setSelectedFacilities] = useState([]);
  const [lineProgress] = useState([
    new Animated.Value(0),
    new Animated.Value(0),
  ]);

  const initialForm = {
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    stayType: "",
    hostelType: "",
    hostelName: "",
    location: "",
    wifi: "",
    parking: "",
    lift: "",
    apartmentName: "",
    bhk: "",
    rent: "",
    tenantType: "",
    commercialName: "",
    usage: "",
    bankName: "",
    upiId: "",
    flatArea: "",
    bedrooms: "",
    bathrooms: "",
    cost: "",
    carParking: "",
    negotiable: "",
    documents: { property: null, identityProof: null, homePics: [] },
    floorsData: [],
  };
  const [isLoading, setIsLoading] = useState(false);
  // const [form, setForm] = useState(initialForm);
  // const handleUpdateFloors = useCallback((floors) => {
  //   setForm((prev) => ({ ...prev, floorsData: floors }));
  // }, []);

  ////added code
  const [form, setForm] = useState(initialForm);
  const [step3Summary, setStep3Summary] = useState("");
  const handleUpdateFloors = useCallback((floors) => {
    setForm((prev) => ({ ...prev, floorsData: floors }));

    const summary = `Total Floors: ${floors.length}`;
    setStep3Summary(summary);
  }, []);

  const [mapRegion, setMapRegion] = useState(null);
  const [locationPermission, setLocationPermission] = useState(null);
  const geocodeTimerRef = useRef(null);
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [selectedPlaceName, setSelectedPlaceName] = useState("");
  const [mapType, setMapType] = useState("standard");

  useEffect(() => {
    if (selectedFacilities.length > 0 && errors.facilities) {
      const newErrors = { ...errors };
      delete newErrors.facilities;
      setErrors(newErrors);
    }
  }, [selectedFacilities, errors]);

  const DEFAULT_REGION = {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 5,
    longitudeDelta: 5,
  };

  const handleStayTypeChange = (nextType) => {
    if (nextType === form.stayType) return;

    const cleared = {
      ...form,
      stayType: nextType,
      // common
      location: "",
      // hostel
      hostelName: "",
      hostelType: "",
      // apartment
      apartmentName: "",
      bhk: "",
      tenantType: "",
      rent: "",
      // commercial
      commercialName: "",
      usage: "",
      // bank details
      bankName: "",
      upiId: "",
      // property related documents (keep identityProof as it's part of registration)
      documents: {
        ...form.documents,
        property: null,
        homePics: [],
      },
      // clear floor data since it's type-specific
      floorsData: [],
    };
    setForm(cleared);
    setMapRegion(null);
    setSelectedPlaceName("");
    setLocationSuggestions([]);
    setSelectedFacilities([]);
    setCustomFacilities([]);
    setErrors({});
  };
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationPermission(status);
    })();
  }, []);

  useEffect(() => {
    if (geocodeTimerRef.current) {
      clearTimeout(geocodeTimerRef.current);
      geocodeTimerRef.current = null;
    }
    const input = form.location.trim();
    if (!input) {
      setMapRegion(null);
      setLocationSuggestions([]);
      setSelectedPlaceName("");
      return;
    }
    geocodeTimerRef.current = setTimeout(async () => {
      try {
        const timeoutMs = 6000;
        if (Platform.OS === "android") {
          const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(input)}`;
          const fetchPromise = fetch(url, {
            headers: { Accept: "application/json" },
          }).then((r) => r.json());
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Geocode timeout")), timeoutMs),
          );
          const items = await Promise.race([fetchPromise, timeoutPromise]);
          if (Array.isArray(items) && items.length > 0) {
            const { lat, lon } = items[0];
            const latitude = parseFloat(lat);
            const longitude = parseFloat(lon);
            if (isFinite(latitude) && isFinite(longitude)) {
              setMapRegion({
                latitude,
                longitude,
                latitudeDelta: 0.0922,
                longitudeDelta: 0.0421,
              });
            } else {
              setMapRegion(null);
            }
            setLocationSuggestions(items);
          } else {
            setMapRegion(null);
            setLocationSuggestions([]);
          }
        } else {
          if (locationPermission !== "granted") return;
          const geocodePromise = Location.geocodeAsync(input);
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Geocode timeout")), timeoutMs),
          );
          const result = await Promise.race([geocodePromise, timeoutPromise]);
          if (Array.isArray(result) && result.length > 0) {
            const { latitude, longitude } = result[0];
            setMapRegion({
              latitude,
              longitude,
              latitudeDelta: 0.0922,
              longitudeDelta: 0.0421,
            });
          } else {
            setMapRegion(null);
          }
          setLocationSuggestions([]);
        }
      } catch (_err) {
        setMapRegion(null);
        setLocationSuggestions([]);
      }
    }, 600);
    return () => {
      if (geocodeTimerRef.current) {
        clearTimeout(geocodeTimerRef.current);
        geocodeTimerRef.current = null;
      }
    };
  }, [form.location, locationPermission]);

  useEffect(() => {
    if (step === 2) {
      Animated.timing(lineProgress[0], {
        toValue: 1,
        duration: 300,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();
    } else if (step === 3) {
      Animated.timing(lineProgress[1], {
        toValue: 1,
        duration: 300,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();
    }
  }, [step, lineProgress]);

  // Validation functions
  const containsEmoji = (s) => {
    if (!s) return false;
    return /[\uD83C-\uDBFF][\uDC00-\uDFFF]|\u200D|\uFE0F|[\u2600-\u27BF]/.test(
      s,
    );
  };
  const validateName = (name) => {
    if (!name || name.length === 0) {
      return t("name_required");
    }
    if (containsEmoji(name)) {
      return t("invalid_name");
    }
    if (!/^[A-Za-z\s]+$/.test(name)) {
      return t("invalid_name");
    }
    if (name.trim().length < 3 || name.trim().length > 30) {
      return t("invalid_name");
    }
    if (!/^[A-Z][a-z\s]*$|^[a-z\s]+$/.test(name)) {
      return t("invalid_name");
    }
    return "";
  };

  const validateEmail = (email) => {
    if (!email) return t("email_required");

    // cannot start with number
    if (/^[0-9]/.test(email)) {
      return t("invalid_email");
    }

    // no consecutive dots
    if (email.includes("..")) {
      return t("invalid_email");
    }

    // gmail format
    const regex = /^[a-zA-Z][a-zA-Z0-9._-]*@gmail\.com$/;

    if (!regex.test(email)) {
      return t("invalid_email");
    }

    return "";
  };

  const validatePhone = (phone) => {
    if (!phone || phone.length === 0) {
      return t("phone_required");
    }
    if (!/^\d{10}$/.test(phone)) return t("invalid_phone");
    if (!/^[6-9]/.test(phone)) return t("invalid_phone");
    if (phone === "0000000000") return t("invalid_phone");
    if (phone.length === 10 && phone.substring(1) === "000000000")
      return t("invalid_phone");
    return "";
  };

  const validatePassword = (password) => {
    if (!password || password.length === 0) {
      return t("password_required");
    }

    // block spaces
    if (password.includes(" ")) {
      return t("spaces_not_allowed");
    }

    // block emojis
    if (containsEmoji(password)) {
      return t("emojis_not_allowed");
    }

    if (password.length < 8) {
      return t("min_8_chars");
    }

    if (
      !/(?=.*[a-z])/.test(password) ||
      !/(?=.*[A-Z])/.test(password) ||
      !/(?=.*\d)/.test(password) ||
      !/(?=.*[@$!%*?&#])/.test(password)
    ) {
      return t("password_format_error");
    }

    return "";
  };

  const validateConfirmPassword = (confirmPassword, password) => {
    if (!confirmPassword || confirmPassword.trim().length === 0) {
      return t("confirm_password_msg");
    }

    if (confirmPassword !== password) {
      return t("passwords_mismatch");
    }

    return "";
  };

  const validateStep1 = () => {
    const nameError = validateName(form.name);
    const emailError = validateEmail(form.email);
    const phoneError = validatePhone(form.phone);
    const passwordError = validatePassword(form.password);
    const confirmPasswordError = validateConfirmPassword(
      form.confirmPassword,
      form.password,
    );

    return (
      !nameError &&
      !emailError &&
      !phoneError &&
      !passwordError &&
      !confirmPasswordError
    );
  };

  // Step 2 Validation Functions
  const validatePropertyName = (value) => {
    if (!value || value.trim().length === 0) {
      return t("field_required");
    }

    if (value.trim().length < 2) {
      return t("min_2_chars");
    }

    return "";
  };

  const validateLocation = (value) => {
    if (!value || value.trim().length === 0) {
      return t("location_required");
    }

    if (value.trim().length < 2) {
      return t("min_location_chars");
    }

    return "";
  };

  const validateRequired = (value, fieldName) => {
    if (!value || value === "") {
      return t("is_required").replace("{field}", fieldName);
    }
    return "";
  };

  const validateStep2 = () => {
    // Stay type must be selected
    if (!form.stayType) return false;

    let isValid = true;

    // Validate based on stay type
    if (form.stayType === "hostel") {
      if (validatePropertyName(form.hostelName)) isValid = false;
      if (validateLocation(form.location)) isValid = false;
      if (validateRequired(form.hostelType, t("hostel_type"))) isValid = false;
    } else if (form.stayType === "apartment") {
      if (validatePropertyName(form.apartmentName)) isValid = false;
      if (validateLocation(form.location)) isValid = false;
      // if (validateRequired(form.bhk, "BHK")) isValid = false;
      if (validateRequired(form.tenantType, t("tenant_type"))) isValid = false;
    } else if (form.stayType === "commercial") {
      if (validatePropertyName(form.commercialName)) isValid = false;
      if (validateLocation(form.location)) isValid = false;
      if (validateRequired(form.usage, t("usage"))) isValid = false;
    }

    // Validate facilities
    if ((!selectedFacilities || selectedFacilities.length === 0) && (!customFacilities || customFacilities.length === 0)) {
      isValid = false;
      setErrors((prev) => ({ ...prev, facilities: t("at_least_one_facility") }));
    }

    if (
      !form.documents.homePics ||
      !Array.isArray(form.documents.homePics) ||
      form.documents.homePics.length === 0
    ) {
      isValid = false;
      setErrors((prev) => ({ ...prev, document_homePics: t("property_images_required") }));
    }

    return isValid;
  };

  const onCoordinatePick = async (coord) => {
    const region = {
      latitude: coord.latitude,
      longitude: coord.longitude,
      latitudeDelta: 0.0922,
      longitudeDelta: 0.0421,
    };
    setMapRegion(region);
    try {
      const res = await Location.reverseGeocodeAsync({
        latitude: coord.latitude,
        longitude: coord.longitude,
      });
      if (Array.isArray(res) && res[0]) {
        const p = res[0];
        const line = [
          p.name,
          p.street,
          p.city,
          p.region,
          p.postalCode,
          p.country,
        ]
          .filter(Boolean)
          .join(", ");
        setSelectedPlaceName(line || t("dropped_pin") || "Dropped pin");
        setForm({ ...form, location: line });
        setErrors({ ...errors, location: "" });
      } else {
        setSelectedPlaceName(t("dropped_pin") || "Dropped pin");
      }
    } catch {
      setSelectedPlaceName(t("dropped_pin") || "Dropped pin");
    }
  };

  const handleGetCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(t("permission_denied") || "Permission Denied", t("allow_location_msg") || "Allow location access to use this feature.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      if (pos?.coords) {
        onCoordinatePick(pos.coords);
      }
    } catch (err) {
      Alert.alert(t("error"), t("could_not_get_location") || "Could not get current location.");
    }
  };

  const openInGoogleMaps = () => {
    const q = mapRegion
      ? `${mapRegion.latitude},${mapRegion.longitude}`
      : (form.location || "").trim();
    if (!q) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      q,
    )}`;
    Linking.openURL(url).catch(() => { });
  };

  const openDirections = async () => {
    if (!mapRegion) return;
    let origin = "Current+Location";
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync({});
        if (pos?.coords) {
          origin = `${pos.coords.latitude},${pos.coords.longitude}`;
        }
      }
    } catch { }
    const dest = `${mapRegion.latitude},${mapRegion.longitude}`;
    const url =
      Platform.OS === "ios"
        ? `http://maps.apple.com/?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(dest)}`
        : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}&travelmode=driving`;
    Linking.openURL(url).catch(() => { });
  };

  const staticMapUrl = (lat, lon) =>
    `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lon}&zoom=14&size=640x240&markers=${lat},${lon},red-pushpin`;
  const navigation = useNavigation();
  const zoomIn = () => {
    if (!mapRegion) return;
    setMapRegion({
      ...mapRegion,
      latitudeDelta: Math.max(mapRegion.latitudeDelta / 1.5, 0.001),
      longitudeDelta: Math.max(mapRegion.longitudeDelta / 1.5, 0.001),
    });
  };
  const zoomOut = () => {
    if (!mapRegion) return;
    setMapRegion({
      ...mapRegion,
      latitudeDelta: Math.min(mapRegion.latitudeDelta * 1.5, 80),
      longitudeDelta: Math.min(mapRegion.longitudeDelta * 1.5, 80),
    });
  };

  const pickDoc = async (key) => {
    const isMultiple = key === "homePics";

    const res = await DocumentPicker.getDocumentAsync({
      multiple: isMultiple,
      type: "image/*", // only images as requested
    });

    if (!res.canceled && res.assets && res.assets.length > 0) {
      const newErrors = { ...errors };
      let hasSizeError = false;

      if (isMultiple) {
        const validAssets = [];

        res.assets.forEach((asset) => {
          const isImage = asset.mimeType?.startsWith("image/");

          if (!isImage) {
            hasSizeError = true;
            newErrors[`document_${key}`] = t("only_images_allowed");
            return;
          }

          // image size limit 5MB
          if (asset.size > 5242880) {
            hasSizeError = true;
            newErrors[`document_${key}`] = t("image_size_limit");
          } else if (asset) {
            validAssets.push(asset);
          }
        });

        if (validAssets.length > 0) {
          const current = Array.isArray(form.documents.homePics)
            ? form.documents.homePics
            : [];

          const updated = [...current, ...validAssets];

          setForm({
            ...form,
            documents: { ...form.documents, homePics: updated },
          });

          if (!hasSizeError) {
            delete newErrors[`document_${key}`];
            delete newErrors.documents;
          }
        }
      }

      setErrors(newErrors);
    }
  };

  const validateAndShowErrors = () => {
    const newErrors = {};

    if (step === 1) {
      const nameError = validateName(form.name);
      const emailError = validateEmail(form.email);
      const phoneError = validatePhone(form.phone);
      const passwordError = validatePassword(form.password);
      const confirmPasswordError = validateConfirmPassword(
        form.confirmPassword,
        form.password,
      );

      if (nameError) newErrors.name = nameError;
      if (emailError) newErrors.email = emailError;
      if (phoneError) newErrors.phone = phoneError;
      if (passwordError) newErrors.password = passwordError;
      if (confirmPasswordError)
        newErrors.confirmPassword = confirmPasswordError;
    } else if (step === 2) {
      // Validate stay type
      const stayTypeError = validateRequired(form.stayType, "Stay type");
      if (stayTypeError) newErrors.stayType = stayTypeError;

      // Validate based on stay type
      if (form.stayType === "hostel") {
        const hostelNameError = validatePropertyName(form.hostelName);
        const locationError = validateLocation(form.location);
        const hostelTypeError = validateRequired(
          form.hostelType,
          t("hostel_type"),
        );
        if (hostelNameError) newErrors.hostelName = hostelNameError;
        if (locationError) newErrors.location = locationError;
        if (hostelTypeError) newErrors.hostelType = hostelTypeError;
      } else if (form.stayType === "apartment") {
        const apartmentNameError = validatePropertyName(form.apartmentName);
        const locationError = validateLocation(form.location);
        const tenantTypeError = validateRequired(
          form.tenantType,
          t("tenant_type"),
        );
        if (apartmentNameError) newErrors.apartmentName = apartmentNameError;
        if (locationError) newErrors.location = locationError;
        if (tenantTypeError) newErrors.tenantType = tenantTypeError;
      } else if (form.stayType === "commercial") {
        const commercialNameError = validatePropertyName(form.commercialName);
        const locationError = validateLocation(form.location);
        const usageError = validateRequired(form.usage, t("usage"));
        if (commercialNameError) newErrors.commercialName = commercialNameError;
        if (locationError) newErrors.location = locationError;
        if (usageError) newErrors.usage = usageError;
      }

      // Validate bank details
      if (form.stayType) {
        // Validate facilities
        if ((!selectedFacilities || selectedFacilities.length === 0) && (!customFacilities || customFacilities.length === 0)) {
          newErrors.facilities = t("at_least_one_facility");
        }

        if (
          !form.documents.homePics ||
          !Array.isArray(form.documents.homePics) ||
          form.documents.homePics.length === 0
        ) {
          newErrors.document_homePics = t("property_images_required");
        }
      }
    }

    setErrors(newErrors);
  };

  const next = () => {
    validateAndShowErrors();

    if (step === 1) {
      if (!validateStep1()) {
        return;
      }
    } else if (step === 2) {
      if (!validateStep2()) {
        return;
      }
    }
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    // ✅ Normalize facilities (VERY IMPORTANT)
    const normalize = (arr) => arr.map(f => f.toLowerCase().trim());
    const normalizedSelected = normalize(selectedFacilities);
    const normalizedCustom = normalize(customFacilities);
    const allFacilities = [...normalizedSelected, ...normalizedCustom];
    const hasFacility = (label) => normalizedSelected.includes(label);

    // --- Geocoding fallback ---
    let finalLat = mapRegion ? mapRegion.latitude : null;
    let finalLon = mapRegion ? mapRegion.longitude : null;

    if (!finalLat || !finalLon) {
      try {
        console.log("Geocoding address before submission...");
        const geo = await Location.geocodeAsync(form.location);
        if (geo && geo.length > 0) {
          finalLat = geo[0].latitude;
          finalLon = geo[0].longitude;
        }
      } catch (e) {
        console.log("Pre-submit geocode error:", e);
      }
    }

    const submitData = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      password: form.password,
      stayType: form.stayType,
      hostelName: form.stayType === "hostel" ? form.hostelName : null,
      hostelType: form.stayType === "hostel" ? form.hostelType : null,
      apartmentName: form.stayType === "apartment" ? form.apartmentName : null,
      bhk: form.stayType === "apartment" ? form.bhk : null,
      tenantType: form.stayType === "apartment" ? form.tenantType : null,
      commercialName: form.stayType === "commercial" ? form.commercialName : null,
      usage: form.stayType === "commercial" ? form.usage : null,
      location: form.location,
      latitude: finalLat ? parseFloat(finalLat.toFixed(10)) : null,
      longitude: finalLon ? parseFloat(finalLon.toFixed(10)) : null,
      facilities: JSON.stringify([...new Set(allFacilities)]),
      wifi: hasFacility("wifi"),
      parking: hasFacility("parking"),
      food: hasFacility("food"),
      lift: hasFacility("lift"),
      power_backup: hasFacility("power backup"),
      security: hasFacility("security"),
      play_area: hasFacility("play area"),
      mess: hasFacility("mess"),
      laundry: hasFacility("laundry"),
      water: hasFacility("water"),
      ac: hasFacility("ac"),
      non_ac: hasFacility("non ac"),
      floors_info: JSON.stringify(form.floorsData || []),
      property_type: form.stayType,
    };

    console.log("SUBMIT DATA:", submitData);

    Alert.alert(t("confirm_registration"), t("confirm_submit_msg"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("submit"),
        onPress: async () => {
          try {
            const formData = new FormData();
            Object.entries(submitData).forEach(([key, value]) => {
              if (value !== null && value !== undefined && value !== "") {
                formData.append(key, String(value));
              }
            });

            formData.append("building_layout", JSON.stringify(form.floorsData || []));

            if (Array.isArray(form.documents?.homePics) && form.documents.homePics.length > 0) {
              form.documents.homePics.forEach((img, index) => {
                if (img?.uri) {
                  formData.append("gallery_images", {
                    uri: img.uri,
                    name: img.name || `gallery_${index}.jpg`,
                    type: img.mimeType || "image/jpeg",
                  });
                }
              });
            }

            const response = await fetch(`${BASE_URL}/api/owner/`, {
              method: "POST",
              body: formData,
            });

            if (response.ok) {
              Alert.alert(t("success"), t("registration_successful"), [
                { text: t("ok") || "OK", onPress: () => navigation.replace("WaitingScreen", { email: form.email }) },
              ]);
            } else {
              Alert.alert(t("error"), t("registration_failed"));
            }
          } catch (error) {
            Alert.alert(t("error"), (t("network_error") || "Network error") + ": " + error.message);
          }
        },
      },
    ]);
  };

  const submit = () => handleSubmit();

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["left", "right", "bottom"]}>
      <StatusBar hidden />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      >
        <View style={{ flex: 1 }}>
          <Modal transparent visible={isLoading} animationType="fade">
              <View style={styles.loadingOverlay}>
                <View style={styles.loadingCard}>
                  <ActivityIndicator size="large" color={NAVY} />
                  <Text style={styles.loadingText}>{t("submitting_registration")}</Text>
                </View>
              </View>
            </Modal>

            <View style={styles.page}>
              <View style={styles.card}>
                <Text style={styles.title}>
                  {
                    [t("registration_form"), t("stay_documents"), t("floor_details")][
                    step - 1
                    ]
                  }
                </Text>

                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="always"
                  nestedScrollEnabled={true}
                  contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
                >
                  {/* STEP INDICATOR */}
                  <View style={styles.stepWrap}>
                    {[1, 2, 3].map((i) => (
                      <React.Fragment key={i}>
                        <View style={styles.stepItem}>
                          <View
                            style={[
                              styles.circle,
                              { backgroundColor: LIGHT_PURPLE },
                            ]}
                          >
                            {step > i ? (
                              <FontAwesome
                                name="check"
                                size={14}
                                color={WHITE}
                              />
                            ) : i === 1 ? (
                              <FontAwesome
                                name="user"
                                size={14}
                                color={WHITE}
                              />
                            ) : i === 2 ? (
                              <FontAwesome
                                name="home"
                                size={14}
                                color={WHITE}
                              />
                            ) : (
                              <FontAwesome
                                name="building"
                                size={14}
                                color={WHITE}
                              />
                            )}
                          </View>

                          <Text style={styles.stepLabel}>
                            {i === 1
                              ? t("registration_step")
                              : i === 2
                                ? t("stay_step")
                                : t("floor_step")}
                          </Text>
                        </View>
                        {i < 3 && (
                          <View style={styles.line}>
                            <Animated.View
                              style={[
                                styles.lineOverlay,
                                {
                                  transform: [
                                    {
                                      scaleX:
                                        i === 1
                                          ? lineProgress[0]
                                          : lineProgress[1],
                                    },
                                  ],
                                },
                              ]}
                            />
                          </View>
                        )}
                      </React.Fragment>
                    ))}
                  </View>

                  {/* ---------- STEP 1 ---------- */}
                  {step === 1 && (
                    <>
                      <Text style={styles.label}>{t("full_name")}</Text>
                      <View style={styles.inputContainer}>
                        <FontAwesome
                          name="user"
                          size={20}
                          color="#7A3FC4" // Vibrant blue color
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={[
                            styles.input,
                            errors.name && styles.inputError,
                            { flex: 1 },
                          ]}
                          placeholder={t("full_name")}
                          placeholderTextColor="gray"
                          value={form.name}
                          onChangeText={(v) => {
                            let filtered = v.replace(/[^A-Za-z\s]/g, "");

                            // limit to 30 characters
                            if (filtered.length > 30) {
                              filtered = filtered.slice(0, 30);
                            }

                            setForm({ ...form, name: filtered });

                            const error = validateName(filtered);
                            setErrors({ ...errors, name: error });
                          }}
                          onBlur={() =>
                            setErrors({
                              ...errors,
                              name: validateName(form.name),
                            })
                          }
                        />
                      </View>
                      {errors.name ? (
                        <Text style={styles.errorText}>{errors.name}</Text>
                      ) : null}

                      <Text style={styles.label}>{t("email_placeholder")}</Text>
                      <View style={styles.inputContainer}>
                        <FontAwesome
                          name="envelope"
                          size={20}
                          color="#7A3FC4" // Vibrant blue color
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={[
                            styles.input,
                            errors.email && styles.inputError,
                            { flex: 1 },
                          ]}
                          placeholder={t("email_placeholder")}
                          placeholderTextColor="gray"
                          value={form.email}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          onChangeText={(v) => {

                            if (v.includes("..")) return;

                            setForm({ ...form, email: v });

                            const error = validateEmail(v);
                            setErrors({ ...errors, email: error });
                          }}
                          onBlur={() =>
                            setErrors({
                              ...errors,
                              email: validateEmail(form.email),
                            })
                          }
                        />
                      </View>
                      {errors.email ? (
                        <Text style={styles.errorText}>{errors.email}</Text>
                      ) : null}
                      <Text style={styles.label}>{t("phone_number")}</Text>
                      <View style={styles.inputContainer}>
                        <FontAwesome
                          name="phone"
                          size={20}
                          color="#7A3FC4" // Vibrant blue color
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={[
                            styles.input,
                            errors.phone && styles.inputError,
                            { flex: 1 },
                          ]}
                          placeholder={t("phone_number")}
                          placeholderTextColor="gray"
                          value={form.phone}
                          keyboardType="numeric"
                          maxLength={10}
                          onChangeText={(v) => {
                            setForm({ ...form, phone: v });

                            const error = validatePhone(v);
                            setErrors({ ...errors, phone: error });
                          }}
                          onBlur={() =>
                            setErrors({
                              ...errors,
                              phone: validatePhone(form.phone),
                            })
                          }
                        />
                      </View>
                      {errors.phone ? (
                        <Text style={styles.errorText}>{errors.phone}</Text>
                      ) : null}

                      <Text style={styles.label}>{t("password_placeholder")}</Text>
                      <View style={styles.inputContainer}>
                        <FontAwesome
                          name="lock"
                          size={20}
                          color="#7A3FC4" // Vibrant blue color
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={[
                            styles.input,
                            errors.password && styles.inputError,
                            { flex: 1 },
                          ]}
                          placeholder={t("password_placeholder")}
                          placeholderTextColor="gray"
                          value={form.password}
                          secureTextEntry={!showPassword}
                          contextMenuHidden={true}
                          selectTextOnFocus={false}
                          onChangeText={(v) => {

                            // block spaces
                            if (v.includes(" ")) return;

                            // block emojis
                            if (containsEmoji(v)) return;

                            setForm({ ...form, password: v });

                            const error = validatePassword(v);
                            setErrors(prev => ({ ...prev, password: error }));
                          }}
                          onBlur={() =>
                            setErrors({
                              ...errors,
                              password: validatePassword(form.password),
                            })
                          }
                        />
                        <TouchableOpacity
                          style={styles.passwordToggle}
                          onPress={() => setShowPassword(!showPassword)}
                        >
                          <FontAwesome
                            name={showPassword ? "eye" : "eye-slash"}
                            size={20}
                            color="#7A3FC4" // Vibrant blue color
                          />
                        </TouchableOpacity>
                      </View>
                      {errors.password ? (
                        <Text style={styles.errorText}>{errors.password}</Text>
                      ) : null}

                      <Text style={styles.label}>{t("confirm_password")}</Text>
                      <View style={styles.inputContainer}>
                        <FontAwesome
                          name="lock"
                          size={20}
                          color="#7A3FC4" // Vibrant blue color
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={[
                            styles.input,
                            errors.confirmPassword && styles.inputError,
                            { flex: 1 },
                          ]}
                          placeholder={t("confirm_password")}
                          placeholderTextColor="gray"
                          value={form.confirmPassword}
                          contextMenuHidden={true}
                          selectTextOnFocus={false}

                          secureTextEntry={!showConfirmPassword}
                          onChangeText={(v) => {
                            setForm({ ...form, confirmPassword: v });

                            const error = validateConfirmPassword(v, form.password);
                            setErrors({ ...errors, confirmPassword: error });
                          }}
                          onBlur={() => {
                            setErrors({
                              ...errors,
                              confirmPassword: validateConfirmPassword(
                                form.confirmPassword,
                                form.password,
                              ),
                            });
                          }}
                        />
                        <TouchableOpacity
                          style={styles.passwordToggle}
                          onPress={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                        >
                          <FontAwesome
                            name={showConfirmPassword ? "eye" : "eye-slash"}
                            size={20}
                            color="#7A3FC4" // Vibrant blue color
                          />
                        </TouchableOpacity>
                      </View>
                      {errors.confirmPassword ? (
                        <Text style={styles.errorText}>
                          {errors.confirmPassword}
                        </Text>
                      ) : null}
                    </>
                  )}

                  {/* ---------- STEP 2 ---------- */}
                  {step === 2 && (
                    <>
                      <Text style={styles.sectionTitle}>{t("stay_documents")}</Text>

                      <Text style={styles.label}>{t("stay_type")}</Text>
                      <Picker
                        selectedValue={form.stayType}
                        onValueChange={(v) => {
                          handleStayTypeChange(v);
                        }}
                        style={[
                          styles.picker,
                          errors.stayType && styles.inputError,
                        ]}
                      >
                        <Picker.Item label={t("select_stay_type")} value="" />
                        <Picker.Item label={t("hostel")} value="hostel" />
                        <Picker.Item label={t("apartment")} value="apartment" />
                        <Picker.Item label={t("commercial")} value="commercial" />
                      </Picker>
                      {errors.stayType ? (
                        <Text style={styles.errorText}>{errors.stayType}</Text>
                      ) : null}

                      {/* HOSTEL */}
                      {form.stayType === "hostel" && (
                        <>
                          <Text style={styles.label}>{t("hostel_name")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.hostelName && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_hostel_name")}
                              placeholderTextColor="gray"
                              value={form.hostelName}
                              onChangeText={(v) => {
                                setForm({ ...form, hostelName: v });
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  hostelName: validatePropertyName(
                                    form.hostelName,
                                  ),
                                })
                              }
                            />
                          </View>
                          {errors.hostelName ? (
                            <Text style={styles.errorText}>
                              {errors.hostelName}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("location")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.location && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_location")}
                              placeholderTextColor="gray"
                              value={form.location}
                              onChangeText={(v) => {
                                 setForm({ ...form, location: v });
                                 if (errors.location) {
                                   setErrors({ ...errors, location: '' });
                                 }
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  location: validateLocation(form.location),
                                })
                              }
                            />
                            <TouchableOpacity
                              onPress={handleGetCurrentLocation}
                               style={{ padding: 8 }}
                             >
                               <MaterialIcons
                                 name='my-location'
                                 size={24}
                                 color='#2563eb'
                               />
                             </TouchableOpacity>
                             <TouchableOpacity
                               onPress={openInGoogleMaps}
                              style={{ padding: 8 }}
                            >
                              <MaterialIcons
                                name="map"
                                size={24}
                                color="gray"
                              />
                            </TouchableOpacity>
                          </View>
                           {errors.location ? (
                             <Text style={styles.errorText}>
                               {errors.location}
                             </Text>
                           ) : null}

                           {Platform.OS === 'android' &&
                             locationSuggestions.length > 0 && (
                               <View style={{ marginBottom: 10 }}>
                                 {locationSuggestions
                                   .slice(0, 5)
                                   .map((item, idx) => (
                                     <TouchableOpacity
                                       key={`${item.place_id || idx}`}
                                       style={styles.suggestionItem}
                                       onPress={() => {
                                         const lat = parseFloat(item.lat);
                                         const lon = parseFloat(item.lon);
                                         if (isFinite(lat) && isFinite(lon)) {
                                           setMapRegion({
                                             latitude: lat,
                                             longitude: lon,
                                             latitudeDelta: 0.0922,
                                             longitudeDelta: 0.0421,
                                           });
                                         }
                                         if (item.display_name) {
                                           setSelectedPlaceName(
                                             item.display_name,
                                           );
                                           setForm({
                                             ...form,
                                             location: item.display_name, }); setErrors({ ...errors, location: "" });
                                           setErrors({ ...errors, location: "" });
                                         }
                                       }}
                                     >
                                       <Text
                                         style={styles.suggestionText}
                                         numberOfLines={1}
                                       >
                                         {item.display_name}
                                       </Text>
                                     </TouchableOpacity>
                                   ))}
                               </View>
                             )}

                          {selectedPlaceName ? (
                            <Text
                              style={{
                                color: "#374151",
                                fontSize: 12,
                                marginBottom: 6,
                              }}
                              numberOfLines={1}
                            >
                              {t("selected")}: {selectedPlaceName}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("hostel_type")}</Text>
                          <Picker
                            selectedValue={form.hostelType}
                            onValueChange={(v) => {
                              setForm({ ...form, hostelType: v });
                              setErrors({
                                ...errors,
                                hostelType: validateRequired(v, t("hostel_type")),
                              });
                            }}
                            style={[
                              styles.picker,
                              errors.hostelType && styles.inputError,
                            ]}
                          >
                            <Picker.Item label={t("select_type")} value="" />
                            <Picker.Item label={t("boys")} value="boys" />
                            <Picker.Item label={t("girls")} value="girls" />
                            <Picker.Item label={t("coliving")} value="coliving" />
                          </Picker>
                          {errors.hostelType ? (
                            <Text style={styles.errorText}>
                              {errors.hostelType}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("facilities")}</Text>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginBottom: 10,
                            }}
                          >
                            <View
                              style={[
                                styles.inputContainer,
                                { flex: 1, marginBottom: 0 },
                              ]}
                            >
                              <TextInput
                                style={[styles.input, { flex: 1 }]}
                                placeholder={t("add_new_facility")}
                                placeholderTextColor="gray"
                                value={newFacilityText}
                                onChangeText={setNewFacilityText}
                              />
                            </View>
                            <TouchableOpacity
                              style={styles.addButton}
                              onPress={() => {
                                if (newFacilityText.trim()) {
                                  setCustomFacilities([
                                    ...customFacilities,
                                    newFacilityText.trim(),
                                  ]);
                                  setNewFacilityText("");
                                }
                              }}
                            >
                              <Text style={styles.addButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {customFacilities.map((facility, index) => (
                              <View key={index} style={styles.facilityTag}>
                                <Text style={styles.facilityText}>
                                  {facility}
                                </Text>
                                <TouchableOpacity
                                  style={styles.removeButton}
                                  onPress={() => {
                                    setCustomFacilities(
                                      customFacilities.filter(
                                        (_, i) => i !== index,
                                      ),
                                    );
                                  }}
                                >
                                  <Text style={styles.removeButtonText}>-</Text>
                                </TouchableOpacity>
                              </View>
                            ))}
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {[
                              t("WiFi") || "WiFi",
                              t("Mess") || "Mess",
                              t("Laundry") || "Laundry",
                              t("Security") || "Security",
                              t("Parking") || "Parking",
                            ].map((label) => {
                              const isSelected =
                                selectedFacilities.includes(label);
                              return (
                                <TouchableOpacity
                                  key={label}
                                  style={[
                                    styles.facilityTag,
                                    isSelected && styles.presetSelected,
                                  ]}
                                  onPress={() => {
                                    const exists =
                                      selectedFacilities.includes(label);
                                    setSelectedFacilities(
                                      exists
                                        ? selectedFacilities.filter(
                                          (f) => f !== label,
                                        )
                                        : [...selectedFacilities, label],
                                    );
                                  }}
                                >
                                  <Text
                                    style={[
                                      styles.facilityText,
                                      isSelected && { color: "#ffffff" },
                                    ]}
                                  >
                                    {label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                          {errors.facilities ? (
                            <Text style={styles.errorText}>
                              {errors.facilities}
                            </Text>
                          ) : null}
                        </>
                      )}

                      {/* APARTMENT */}
                      {form.stayType === "apartment" && (
                        <>
                          <Text style={styles.label}>{t("apartment_name")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.apartmentName && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_apartment_name")}
                              placeholderTextColor="gray"
                              value={form.apartmentName}
                              onChangeText={(v) => {
                                setForm({ ...form, apartmentName: v });
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  apartmentName: validatePropertyName(
                                    form.apartmentName,
                                  ),
                                })
                              }
                            />
                          </View>
                          {errors.apartmentName ? (
                            <Text style={styles.errorText}>
                              {errors.apartmentName}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("location")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.location && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_location")}
                              placeholderTextColor="gray"
                              value={form.location}
                              onChangeText={(v) => {
                                 setForm({ ...form, location: v });
                                 if (errors.location) {
                                   setErrors({ ...errors, location: '' });
                                 }
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  location: validateLocation(form.location),
                                })
                              }
                            />
                            <TouchableOpacity
                              onPress={handleGetCurrentLocation}
                               style={{ padding: 8 }}
                             >
                               <MaterialIcons
                                 name='my-location'
                                 size={24}
                                 color='#2563eb'
                               />
                             </TouchableOpacity>
                             <TouchableOpacity
                               onPress={openInGoogleMaps}
                              style={{ padding: 8 }}
                            >
                              <MaterialIcons
                                name="map"
                                size={24}
                                color="gray"
                              />
                            </TouchableOpacity>
                          </View>
                          {errors.location ? (
                            <Text style={styles.errorText}>
                              {errors.location}
                            </Text>
                          ) : null}

                          {Platform.OS === "android" &&
                            locationSuggestions.length > 0 && (
                              <View style={{ marginBottom: 10 }}>
                                {locationSuggestions
                                  .slice(0, 5)
                                  .map((item, idx) => (
                                    <TouchableOpacity
                                      key={`${item.place_id || idx}`}
                                      style={styles.suggestionItem}
                                      onPress={() => {
                                        const lat = parseFloat(item.lat);
                                        const lon = parseFloat(item.lon);
                                        if (isFinite(lat) && isFinite(lon)) {
                                          setMapRegion({
                                            latitude: lat,
                                            longitude: lon,
                                            latitudeDelta: 0.0922,
                                            longitudeDelta: 0.0421,
                                          });
                                        }
                                        if (item.display_name) {
                                          setSelectedPlaceName(
                                            item.display_name,
                                          );
                                          setForm({
                                            ...form,
                                            location: item.display_name, }); setErrors({ ...errors, location: "" });
                                        }
                                      }}
                                    >
                                      <View
                                        style={{
                                          flexDirection: "row",
                                          alignItems: "center",
                                          justifyContent: "space-between",
                                        }}
                                      >
                                        <Text
                                          style={styles.suggestionText}
                                          numberOfLines={1}
                                        >
                                          {item.display_name}
                                        </Text>
                                        <TouchableOpacity
                                          style={{
                                            paddingHorizontal: 8,
                                            paddingVertical: 4,
                                          }}
                                          onPress={() => {
                                            const q =
                                              item.lat && item.lon
                                                ? `${item.lat},${item.lon}`
                                                : item.display_name || "";
                                            if (!q) return;
                                            const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                              q,
                                            )}`;
                                            Linking.openURL(url).catch(
                                              () => { },
                                            );
                                          }}
                                        >
                                          <Text
                                            style={{
                                              color: "#2563eb",
                                              fontWeight: "600",
                                            }}
                                          >
                                            {t("open") || "Open"}
                                          </Text>
                                        </TouchableOpacity>
                                      </View>
                                    </TouchableOpacity>
                                  ))}
                              </View>
                            )}

                          {mapRegion && (
                            <View style={styles.mapWrap}>
                              <MapView
                                provider={PROVIDER_GOOGLE}
                                style={styles.map}
                                region={mapRegion}
                                mapType={mapType}
                                showsUserLocation
                                showsMyLocationButton
                                onPress={(e) =>
                                  onCoordinatePick(e.nativeEvent.coordinate)
                                }
                              >
                                <Marker
                                  coordinate={mapRegion}
                                  pinColor="red"
                                  title={
                                    selectedPlaceName ||
                                    form.location ||
                                    t("selected_location")
                                  }
                                  draggable
                                  onDragEnd={(e) =>
                                    onCoordinatePick(e.nativeEvent.coordinate)
                                  }
                                />
                              </MapView>
                              <View style={styles.mapControls}>
                                <TouchableOpacity
                                  style={styles.zoomBtn}
                                  onPress={zoomIn}
                                >
                                  <Text style={styles.zoomText}>+</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.zoomBtn, { marginTop: 6 }]}
                                  onPress={zoomOut}
                                >
                                  <Text style={styles.zoomText}>-</Text>
                                </TouchableOpacity>
                                <View style={styles.mapToggleWrap}>
                                  <TouchableOpacity
                                    style={[
                                      styles.mapToggleBtn,
                                      mapType === "standard" &&
                                      styles.mapToggleActive,
                                    ]}
                                    onPress={() => setMapType("standard")}
                                  >
                                    <Text
                                      style={[
                                        styles.mapToggleText,
                                        mapType === "standard" &&
                                        styles.mapToggleTextActive,
                                      ]}
                                    >
                                      {t("map") || "Map"}
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[
                                      styles.mapToggleBtn,
                                      mapType === "satellite" &&
                                      styles.mapToggleActive,
                                      { marginLeft: 6 },
                                    ]}
                                    onPress={() => setMapType("satellite")}
                                  >
                                    <Text
                                      style={[
                                        styles.mapToggleText,
                                        mapType === "satellite" &&
                                        styles.mapToggleTextActive,
                                      ]}
                                    >
                                      {t("sat") || "Sat"}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            </View>
                          )}
                          {mapRegion && (
                            <View
                              style={{
                                flexDirection: "row",
                                marginTop: 8,
                                marginBottom: 10,
                              }}
                            >
                              <TouchableOpacity
                                style={styles.mapActionBtn}
                                onPress={async () => {
                                  try {
                                    const { status } =
                                      await Location.requestForegroundPermissionsAsync();
                                    if (status !== "granted") return;
                                    const pos =
                                      await Location.getCurrentPositionAsync(
                                        {},
                                      );
                                    if (pos?.coords) {
                                      setMapRegion({
                                        latitude: pos.coords.latitude,
                                        longitude: pos.coords.longitude,
                                        latitudeDelta: 0.0922,
                                        longitudeDelta: 0.0421,
                                      });
                                      setSelectedPlaceName(t("current_location") || "Current location");
                                    }
                                  } catch { }
                                }}
                              >
                                <Text style={styles.mapActionText}>
                                  {t("use_current_location")}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.mapActionBtn, { marginLeft: 8 }]}
                                onPress={openDirections}
                              >
                                <Text style={styles.mapActionText}>
                                  {t("navigate")}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          )}

                          <Text style={styles.label}>{t("tenant_type")}</Text>
                          <Picker
                            selectedValue={form.tenantType}
                            onValueChange={(v) => {
                              setForm({ ...form, tenantType: v });
                            }}
                            style={[
                              styles.picker,
                              errors.tenantType && styles.inputError,
                            ]}
                          >
                            <Picker.Item label={t("select")} value="" />
                            <Picker.Item label={t("family")} value="family" />
                            <Picker.Item label={t("bachelors")} value="bachelors" />
                          </Picker>
                          {errors.tenantType ? (
                            <Text style={styles.errorText}>
                              {errors.tenantType}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("facilities")}</Text>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginBottom: 10,
                            }}
                          >
                            <View
                              style={[
                                styles.inputContainer,
                                { flex: 1, marginBottom: 0 },
                              ]}
                            >
                              <TextInput
                                style={[styles.input, { flex: 1 }]}
                                placeholder={t("add_new_facility")}
                                placeholderTextColor="gray"
                                value={newFacilityText}
                                onChangeText={setNewFacilityText}
                              />
                            </View>
                            <TouchableOpacity
                              style={styles.addButton}
                              onPress={() => {
                                if (newFacilityText.trim()) {
                                  setCustomFacilities([
                                    ...customFacilities,
                                    newFacilityText.trim(),
                                  ]);
                                  setNewFacilityText("");
                                }
                              }}
                            >
                              <Text style={styles.addButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {customFacilities.map((facility, index) => (
                              <View key={index} style={styles.facilityTag}>
                                <Text style={styles.facilityText}>
                                  {facility}
                                </Text>
                                <TouchableOpacity
                                  style={styles.removeButton}
                                  onPress={() => {
                                    setCustomFacilities(
                                      customFacilities.filter(
                                        (_, i) => i !== index,
                                      ),
                                    );
                                  }}
                                >
                                  <Text style={styles.removeButtonText}>-</Text>
                                </TouchableOpacity>
                              </View>
                            ))}
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {[
                              t("Parking") || "Parking",
                              t("Lift") || "Lift",
                              t("Power Backup") || "Power Backup",
                              t("Security") || "Security",
                              t("Play Area") || "Play Area",
                            ].map((label) => {
                              const isSelected =
                                selectedFacilities.includes(label);
                              return (
                                <TouchableOpacity
                                  key={label}
                                  style={[
                                    styles.facilityTag,
                                    isSelected && styles.presetSelected,
                                  ]}
                                  onPress={() => {
                                    const exists =
                                      selectedFacilities.includes(label);
                                    setSelectedFacilities(
                                      exists
                                        ? selectedFacilities.filter(
                                          (f) => f !== label,
                                        )
                                        : [...selectedFacilities, label],
                                    );
                                  }}
                                >
                                  <Text
                                    style={[
                                      styles.facilityText,
                                      isSelected && { color: "#ffffff" },
                                    ]}
                                  >
                                    {label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                          {errors.facilities ? (
                            <Text style={styles.errorText}>
                              {errors.facilities}
                            </Text>
                          ) : null}
                        </>
                      )}

                      {/* COMMERCIAL */}
                      {form.stayType === "commercial" && (
                        <>
                          <Text style={styles.label}>{t("property_name")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.commercialName && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_property_name")}
                              placeholderTextColor="gray"
                              value={form.commercialName}
                              onChangeText={(v) => {
                                setForm({ ...form, commercialName: v });
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  commercialName: validatePropertyName(
                                    form.commercialName,
                                  ),
                                })
                              }
                            />
                          </View>
                          {errors.commercialName ? (
                            <Text style={styles.errorText}>
                              {errors.commercialName}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("location")}</Text>
                          <View
                            style={[
                              styles.inputContainer,
                              styles.inputContainerStep2,
                            ]}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                errors.location && styles.inputError,
                                { flex: 1 },
                              ]}
                              placeholder={t("enter_location")}
                              placeholderTextColor="gray"
                              value={form.location}
                              onChangeText={(v) => {
                                 setForm({ ...form, location: v });
                                 if (errors.location) {
                                   setErrors({ ...errors, location: '' });
                                 }
                              }}
                              onBlur={() =>
                                setErrors({
                                  ...errors,
                                  location: validateLocation(form.location),
                                })
                              }
                            />
                             <TouchableOpacity
                               onPress={handleGetCurrentLocation}
                               style={{ padding: 8 }}
                             >
                               <MaterialIcons
                                 name='my-location'
                                 size={24}
                                 color='#2563eb'
                               />
                             </TouchableOpacity>
                            <TouchableOpacity
                              onPress={openInGoogleMaps}
                              style={{ padding: 8 }}
                            >
                              <MaterialIcons
                                name="map"
                                size={24}
                                color="gray"
                              />
                            </TouchableOpacity>
                          </View>
                          {errors.location ? (
                            <Text style={styles.errorText}>
                              {errors.location}
                            </Text>
                          ) : null}

                          {Platform.OS === "android" &&
                            locationSuggestions.length > 0 && (
                              <View style={{ marginBottom: 10 }}>
                                {locationSuggestions
                                  .slice(0, 5)
                                  .map((item, idx) => (
                                    <TouchableOpacity
                                      key={`${item.place_id || idx}`}
                                      style={styles.suggestionItem}
                                      onPress={() => {
                                        const lat = parseFloat(item.lat);
                                        const lon = parseFloat(item.lon);
                                        if (isFinite(lat) && isFinite(lon)) {
                                          setMapRegion({
                                            latitude: lat,
                                            longitude: lon,
                                            latitudeDelta: 0.0922,
                                            longitudeDelta: 0.0421,
                                          });
                                        }
                                        if (item.display_name) {
                                          setSelectedPlaceName(
                                            item.display_name,
                                          );
                                        }
                                      }}
                                    >
                                      <Text
                                        style={styles.suggestionText}
                                        numberOfLines={1}
                                      >
                                        {item.display_name}
                                      </Text>
                                    </TouchableOpacity>
                                  ))}
                              </View>
                            )}

                          {mapRegion && (
                            <View style={styles.mapWrap}>
                              <MapView
                                provider={PROVIDER_GOOGLE}
                                style={styles.map}
                                region={mapRegion}
                                mapType={mapType}
                                showsUserLocation
                                showsMyLocationButton
                                onPress={(e) =>
                                  onCoordinatePick(e.nativeEvent.coordinate)
                                }
                              >
                                <Marker
                                  coordinate={mapRegion}
                                  pinColor="red"
                                  title={
                                    selectedPlaceName ||
                                    form.location ||
                                    t("selected_location")
                                  }
                                  draggable
                                  onDragEnd={(e) =>
                                    onCoordinatePick(e.nativeEvent.coordinate)
                                  }
                                />
                              </MapView>
                              <View style={styles.mapControls}>
                                <TouchableOpacity
                                  style={styles.zoomBtn}
                                  onPress={zoomIn}
                                >
                                  <Text style={styles.zoomText}>+</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.zoomBtn, { marginTop: 6 }]}
                                  onPress={zoomOut}
                                >
                                  <Text style={styles.zoomText}>-</Text>
                                </TouchableOpacity>
                                <View style={styles.mapToggleWrap}>
                                  <TouchableOpacity
                                    style={[
                                      styles.mapToggleBtn,
                                      mapType === "standard" &&
                                      styles.mapToggleActive,
                                    ]}
                                    onPress={() => setMapType("standard")}
                                  >
                                    <Text
                                      style={[
                                        styles.mapToggleText,
                                        mapType === "standard" &&
                                        styles.mapToggleTextActive,
                                      ]}
                                    >
                                      {t("map") || "Map"}
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[
                                      styles.mapToggleBtn,
                                      mapType === "satellite" &&
                                      styles.mapToggleActive,
                                      { marginLeft: 6 },
                                    ]}
                                    onPress={() => setMapType("satellite")}
                                  >
                                    <Text
                                      style={[
                                        styles.mapToggleText,
                                        mapType === "satellite" &&
                                        styles.mapToggleTextActive,
                                      ]}
                                    >
                                      {t("sat") || "Sat"}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            </View>
                          )}
                          {mapRegion && (
                            <View
                              style={{
                                flexDirection: "row",
                                marginTop: 8,
                                marginBottom: 10,
                              }}
                            >
                              <TouchableOpacity
                                style={styles.mapActionBtn}
                                onPress={async () => {
                                  try {
                                    const { status } =
                                      await Location.requestForegroundPermissionsAsync();
                                    if (status !== "granted") return;
                                    const pos =
                                      await Location.getCurrentPositionAsync(
                                        {},
                                      );
                                    if (pos?.coords) {
                                      setMapRegion({
                                        latitude: pos.coords.latitude,
                                        longitude: pos.coords.longitude,
                                        latitudeDelta: 0.0922,
                                        longitudeDelta: 0.0421,
                                      });
                                      setSelectedPlaceName(t("current_location") || "Current location");
                                    }
                                  } catch { }
                                }}
                              >
                                <Text style={styles.mapActionText}>
                                  {t("use_current_location")}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.mapActionBtn, { marginLeft: 8 }]}
                                onPress={openDirections}
                              >
                                <Text style={styles.mapActionText}>
                                  {t("navigate")}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          )}
                          {selectedPlaceName ? (
                            <Text
                              style={{
                                color: "#374151",
                                fontSize: 12,
                                marginBottom: 6,
                              }}
                              numberOfLines={1}
                            >
                              {t("selected")}: {selectedPlaceName}
                            </Text>
                          ) : null}

                          <Text style={styles.label}>{t("usage")}</Text>
                          <Picker
                            selectedValue={form.usage}
                            onValueChange={(v) => {
                              setForm({ ...form, usage: v });
                            }}
                            style={[
                              styles.picker,
                              errors.usage && styles.inputError,
                            ]}
                          >
                            <Picker.Item label={t("select")} value="" />
                            <Picker.Item label={t("lease")} value="lease" />
                            <Picker.Item label={t("rent")} value="rent" />
                          </Picker>
                          {errors.usage ? (
                            <Text style={styles.errorText}>{errors.usage}</Text>
                          ) : null}

                          <Text style={styles.label}>{t("facilities")}</Text>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginBottom: 10,
                            }}
                          >
                            <View
                              style={[
                                styles.inputContainer,
                                { flex: 1, marginBottom: 0 },
                              ]}
                            >
                              <TextInput
                                style={[styles.input, { flex: 1 }]}
                                placeholder={t("add_new_facility")}
                                placeholderTextColor="gray"
                                value={newFacilityText}
                                onChangeText={setNewFacilityText}
                              />
                            </View>
                            <TouchableOpacity
                              style={styles.addButton}
                              onPress={() => {
                                if (newFacilityText.trim()) {
                                  setCustomFacilities([
                                    ...customFacilities,
                                    newFacilityText.trim(),
                                  ]);
                                  setNewFacilityText("");
                                }
                              }}
                            >
                              <Text style={styles.addButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {customFacilities.map((facility, index) => (
                              <View key={index} style={styles.facilityTag}>
                                <Text style={styles.facilityText}>
                                  {facility}
                                </Text>
                                <TouchableOpacity
                                  style={styles.removeButton}
                                  onPress={() => {
                                    setCustomFacilities(
                                      customFacilities.filter(
                                        (_, i) => i !== index,
                                      ),
                                    );
                                  }}
                                >
                                  <Text style={styles.removeButtonText}>-</Text>
                                </TouchableOpacity>
                              </View>
                            ))}
                          </View>
                          <View
                            style={{
                              flexDirection: "row",
                              flexWrap: "wrap",
                              marginBottom: 10,
                            }}
                          >
                            {[
                              t("Water") || "Water",
                              t("Parking") || "Parking",
                              t("Lift") || "Lift",
                              t("AC") || "AC",
                              t("Non AC") || "Non AC",
                              t("Power Backup") || "Power Backup",
                            ].map((label) => {
                              const isSelected =
                                selectedFacilities.includes(label);
                              return (
                                <TouchableOpacity
                                  key={label}
                                  style={[
                                    styles.facilityTag,
                                    isSelected && styles.presetSelected,
                                  ]}
                                  onPress={() => {
                                    const exists =
                                      selectedFacilities.includes(label);
                                    setSelectedFacilities(
                                      exists
                                        ? selectedFacilities.filter(
                                          (f) => f !== label,
                                        )
                                        : [...selectedFacilities, label],
                                    );
                                  }}
                                >
                                  <Text
                                    style={[
                                      styles.facilityText,
                                      isSelected && { color: "#ffffff" },
                                    ]}
                                  >
                                    {label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                          {errors.facilities ? (
                            <Text style={styles.errorText}>
                              {errors.facilities}
                            </Text>
                          ) : null}
                        </>
                      )}

                      {/* Home pictures (multiple) */}
                      {form.stayType !== "" && (
                        <View style={{ marginVertical: 5 }}>
                          <Text style={styles.label}>
                            {form.stayType === "hostel"
                              ? t("hostel_images")
                              : form.stayType === "apartment"
                                ? t("apartment_images")
                                : t("commercial_images")}
                          </Text>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                            }}
                          >
                            <TouchableOpacity
                              style={[
                                styles.btn,
                                {
                                  flex: 1,
                                  backgroundColor:
                                    Array.isArray(form.documents.homePics) &&
                                      form.documents.homePics.length > 0
                                      ? "#10b981" // Green for success
                                      : LIGHT_PURPLE,
                                },
                                errors.document_homePics && {
                                  borderColor: "#dc2626",
                                  borderWidth: 2,
                                },
                              ]}
                              onPress={() => pickDoc("homePics")}
                            >
                              <Text style={{ color: "#fff" }}>
                                {Array.isArray(form.documents.homePics) &&
                                  form.documents.homePics.length > 0
                                  ? `${t("uploaded")} ${form.documents.homePics.length} ✓`
                                  : t("upload_images")}
                              </Text>
                            </TouchableOpacity>

                            {Array.isArray(form.documents.homePics) &&
                              form.documents.homePics.length > 0 && (
                                <TouchableOpacity
                                  style={[
                                    styles.btn,
                                    {
                                      marginLeft: 10,
                                      backgroundColor: LIGHT_PURPLE,
                                      paddingHorizontal: 15,
                                    },
                                  ]}
                                  onPress={() => pickDoc("homePics")}
                                >
                                  <Text style={{ color: "#fff" }}>
                                    + {t("add_image")}
                                  </Text>
                                </TouchableOpacity>
                              )}
                          </View>
                          {errors.document_homePics ? (
                            <Text style={styles.errorText}>
                              {errors.document_homePics}
                            </Text>
                          ) : null}
                          {Array.isArray(form.documents.homePics) &&
                            form.documents.homePics.length > 0 && (
                              <View
                                style={{
                                  flexDirection: "row",
                                  flexWrap: "wrap",
                                  marginTop: 8,
                                }}
                              >
                                {form.documents.homePics.map((img, idx) => (
                                  <View
                                    key={idx}
                                    style={{
                                      marginRight: 8,
                                      marginBottom: 8,
                                      position: "relative",
                                    }}
                                  >
                                    <Image
                                      source={{ uri: img.uri }}
                                      style={{
                                        width: 64,
                                        height: 64,
                                        borderRadius: 6,
                                        borderWidth: 1,
                                        borderColor: "#cbd5e0",
                                      }}
                                    />
                                    <TouchableOpacity
                                      onPress={() => {
                                        const current = Array.isArray(
                                          form.documents.homePics,
                                        )
                                          ? form.documents.homePics
                                          : [];
                                        const updated = current.filter(
                                          (_, i) => i !== idx,
                                        );
                                        const newErrors = { ...errors };
                                        if (updated.length === 0) {
                                          newErrors.document_homePics =
                                            t("property_images_required");
                                        } else {
                                          delete newErrors.document_homePics;
                                        }
                                        setForm({
                                          ...form,
                                          documents: {
                                            ...form.documents,
                                            homePics: updated,
                                          },
                                        });
                                        setErrors(newErrors);
                                      }}
                                      style={{
                                        position: "absolute",
                                        top: -6,
                                        right: -6,
                                        backgroundColor: "#dc2626",
                                        borderRadius: 10,
                                        paddingHorizontal: 6,
                                        paddingVertical: 2,
                                      }}
                                    >
                                      <Text style={{ color: "#fff" }}>x</Text>
                                    </TouchableOpacity>
                                  </View>
                                ))}
                              </View>
                            )}
                        </View>
                      )}
                    </>
                  )}
 

                  {/* ---------- STEP 3 ---------- */}
                  {step === 3 && (
                    <Step3 form={form} onUpdateFloors={handleUpdateFloors} />
                  )}

                  <View style={styles.actionBar}>
                    {step > 1 && (
                      <TouchableOpacity
                        style={[styles.btn, { flex: 1, marginRight: 8 }]}
                        onPress={() => setStep(step - 1)}
                      >
                        <Text style={{ color: "#fff" }}>{t("back") || "Back"}</Text>
                      </TouchableOpacity>
                    )}

                    {step < 3 ? (
                      <TouchableOpacity
                        style={[
                          styles.btn,
                          { flex: 1 },
                        ]}
                        onPress={next}
                      >
                        <Text style={{ color: "#fff" }}>{t("next") || "Next"}</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.btn,
                          { flex: 1, backgroundColor: "#6F6ED1" },
                        ]}
                        onPress={() => {
                          const floors = form.floorsData || [];

                          // Check floor
                          if (floors.length < 1) {
                            Alert.alert(t("error"), t("add_at_least_1_floor"));
                            return;
                          }

                          // HOSTEL → Rooms required
                          if (form.stayType === "hostel") {
                            const totalRooms = floors.reduce(
                              (sum, floor) =>
                                sum + (floor.rooms ? floor.rooms.length : 0),
                              0,
                            );

                            if (totalRooms < 1) {
                              Alert.alert(
                                t("error"),
                                t("add_at_least_1_room"),
                              );
                              return;
                            }
                          }

                          // APARTMENT → Flats required
                          if (form.stayType === "apartment") {
                            const totalFlats = floors.reduce(
                              (sum, floor) =>
                                sum + (floor.flats ? floor.flats.length : 0),
                              0,
                            );

                            if (totalFlats < 1) {
                              Alert.alert(
                                t("error"),
                                t("add_at_least_1_flat"),
                              );
                              return;
                            }
                          }

                          // COMMERCIAL → Sections required
                          if (form.stayType === "commercial") {
                            const totalSections = floors.reduce(
                              (sum, floor) =>
                                sum + (floor.sections ? floor.sections.length : 0),
                              0,
                            );

                            if (totalSections < 1) {
                              Alert.alert(
                                t("error"),
                                t("add_at_least_1_section"),
                              );
                              return;
                            }

                            for (const floor of floors) {
                              for (const section of floor.sections || []) {
                                if (!section.area) {
                                  Alert.alert(
                                    t("error"),
                                    `${t("enter_area_sqft").replace("{floor}", floor.floorNo).replace("{section}", section.sectionNo)}`,
                                  );
                                  return;
                                }
                              }
                            }
                          }

                          submit();
                        }}
                      >
                        <Text style={{ color: "#fff" }}>{t("submit") || "Submit"}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </ScrollView>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

function Step3({ form, onUpdateFloors }) {
  const { t } = useLanguage();
  const stayType = form?.stayType || "";
  const [floorInput, setFloorInput] = useState("");
  const [roomInput, setRoomInput] = useState("");
  const [floors, setFloors] = useState(form?.floorsData || []);
  const [buildingOpen, setBuildingOpen] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomsOpen, setRoomsOpen] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFloors, setSelectedFloors] = useState([]);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const [roomSelectionMode, setRoomSelectionMode] = useState(false);
  const [selectedRooms, setSelectedRooms] = useState([]);
  const [roomBatchModalOpen, setRoomBatchModalOpen] = useState(false);

  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const roomSlideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  useEffect(() => {
    if (buildingOpen) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    } else {
      slideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [buildingOpen, slideAnim]);

  useEffect(() => {
    if (roomsOpen) {
      Animated.timing(roomSlideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      roomSlideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [roomsOpen, roomSlideAnim]);

  useEffect(() => {
    if (typeof onUpdateFloors === "function") {
      onUpdateFloors(floors);
    }
  }, [floors, onUpdateFloors]);

  const generateFloors = () => {
    Keyboard.dismiss();
    const num = parseInt(floorInput);
    if (isNaN(num) || num <= 0) return;
    const capped = Math.min(60, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_floors"));
    }
    setFloors((prevFloors) => {
      const currentCount = prevFloors.length;
      if (capped === currentCount) return prevFloors;
      if (capped > currentCount) {
        const newFloors = Array.from(
          { length: capped - currentCount },
          (_, i) => ({
            floorNo: currentCount + i + 1,
            rooms: [],
          }),
        );
        return [...prevFloors, ...newFloors];
      }
      return prevFloors.slice(0, capped);
    });
  };

  const addFloorManually = () => {
    setFloors((prevFloors) => {
      if (prevFloors.length >= 60) {
        Alert.alert(t("limit") || "Limit", t("limit_floors"));
        return prevFloors;
      }

      return [
        ...prevFloors,
        {
          floorNo: prevFloors.length + 1,
          rooms: [],
        },
      ];
    });
  };

  const handleLongPress = (index) => {
    setSelectionMode(true);
    setSelectedFloors([index]);
  };

  const handlePress = (index) => {
    if (selectionMode) {
      if (selectedFloors.includes(index)) {
        const next = selectedFloors.filter((i) => i !== index);
        setSelectedFloors(next);
        if (next.length === 0) setSelectionMode(false);
      } else {
        setSelectedFloors([...selectedFloors, index]);
      }
    } else {
      setSelectedFloor(index);
      setSelectedRoom(null);
      setRoomsOpen(true);
    }
  };

  const deleteSelectedFloors = () => {
    Alert.alert(t("delete") + " " + t("floors"), t("delete_floors_confirm").replace("{count}", selectedFloors.length), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => {
          const remaining = floors.filter(
            (_, idx) => !selectedFloors.includes(idx),
          );
          setFloors(remaining.map((f, i) => ({ ...f, floorNo: i + 1 })));
          setSelectionMode(false);
          setSelectedFloors([]);
        },
      },
    ]);
  };

  const applyBatchRooms = () => {
    const num = parseInt(roomInput);
    if (isNaN(num) || num <= 0) return;
    const capped = Math.min(30, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_rooms"));
    }
    const updated = [...floors];
    selectedFloors.forEach((idx) => {
      updated[idx].rooms = Array.from({ length: capped }, (_, i) => ({
        roomNo: i + 1,
        beds: 1,
      }));
    });
    setFloors(updated);
    setRoomInput("");
    setBatchModalOpen(false);
    setSelectionMode(false);
    setSelectedFloors([]);
  };

  const addRoomManually = () => {
    if (selectedFloor === null) return;
    const updated = [...floors];
    const currentRooms = updated[selectedFloor].rooms;
    if (currentRooms.length >= 30) {
      Alert.alert(t("limit") || "Limit", t("limit_rooms"));
      return;
    }
    const newRoom = { roomNo: currentRooms.length + 1, beds: 1 };
    updated[selectedFloor].rooms = [...currentRooms, newRoom];
    setFloors(updated);
  };

  const handleRoomLongPress = (index) => {
    setRoomSelectionMode(true);
    setSelectedRooms([index]);
  };

  const handleRoomPress = (index) => {
    if (roomSelectionMode) {
      if (selectedRooms.includes(index)) {
        const next = selectedRooms.filter((i) => i !== index);
        setSelectedRooms(next);
        if (next.length === 0) setRoomSelectionMode(false);
      } else {
        setSelectedRooms([...selectedRooms, index]);
      }
    } else {
      setSelectedRoom(selectedRoom === index ? null : index);
    }
  };

  const deleteSelectedRooms = () => {
    Alert.alert(t("delete") + " " + t("rooms"), t("delete_rooms_confirm").replace("{count}", selectedRooms.length), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => {
          const updated = [...floors];
          const remainingRooms = updated[selectedFloor].rooms.filter(
            (_, idx) => !selectedRooms.includes(idx),
          );
          updated[selectedFloor].rooms = remainingRooms.map((r, i) => ({
            ...r,
            roomNo: i + 1,
          }));
          setFloors(updated);
          setRoomSelectionMode(false);
          setSelectedRooms([]);
        },
      },
    ]);
  };

  const applyBatchSharing = () => {
    const num = parseInt(roomInput);
    if (isNaN(num) || num <= 0) return;
    const updated = [...floors];
    selectedRooms.forEach((idx) => {
      updated[selectedFloor].rooms[idx].beds = Math.min(8, num);
    });
    setFloors(updated);
    setRoomInput("");
    setRoomBatchModalOpen(false);
    setRoomSelectionMode(false);
    setSelectedRooms([]);
  };

  const updateBeds = (change) => {
    const updated = [...floors];
    const room = updated[selectedFloor].rooms[selectedRoom];
    room.beds = Math.max(1, Math.min(8, room.beds + change));
    setFloors(updated);
  };

  const generateRoomsForFloor = () => {
    const num = parseInt(roomInput);
    if (isNaN(num) || num <= 0 || selectedFloor === null) return;
    const capped = Math.min(30, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_rooms"));
    }
    const updated = [...floors];
    updated[selectedFloor].rooms = Array.from({ length: capped }, (_, i) => ({
      roomNo: i + 1,
      beds: 1,
    }));
    setFloors(updated);
    setRoomInput("");
  };

  const totalRoomsCount = floors.reduce((acc, f) => acc + f.rooms.length, 0);
  const currentFloorRooms =
    selectedFloor !== null ? floors[selectedFloor]?.rooms.length : 0;
  const currentFloorBeds =
    selectedFloor !== null
      ? floors[selectedFloor]?.rooms.reduce((sum, r) => sum + r.beds, 0)
      : 0;

  return stayType === "apartment" ? (
    <ApartmentLayout onUpdateFloors={onUpdateFloors} />
  ) : stayType === "commercial" ? (
    <CommercialLayout onUpdateFloors={onUpdateFloors} />
  ) : (
    <View style={step3Styles.container}>
      <View
        style={{ paddingBottom: 40 }}
      >
        <View style={step3Styles.row}>
          <TextInput
            placeholder={t("no_of_floors")}
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            value={floorInput}
            onChangeText={setFloorInput}
            style={step3Styles.input}
          />
          <TouchableOpacity style={step3Styles.setBtn} onPress={generateFloors}>
            <Text style={step3Styles.btnText}>
              {floors.length ? t("update") : t("add")}
            </Text>
          </TouchableOpacity>
        </View>

        {floors.length > 0 ? (
          <View style={step3Styles.centerContainer}>
            <TouchableOpacity
              style={step3Styles.buildingBox}
              onPress={() => setBuildingOpen(true)}
              activeOpacity={0.9}
            >
              <View style={step3Styles.iconCircle}>
                <Ionicons name="business" size={50} color={LIGHT_PURPLE} />
              </View>
              
              <Text style={step3Styles.buildingSubText}>
                {floors.length} {t("floors")} • {totalRoomsCount} {t("rooms")} {t("total") || "total"}
              </Text>
              <Text style={step3Styles.buildingText}>{t("configure_building")}</Text>
              <View style={step3Styles.manageBadge}>
                <Text style={step3Styles.manageText}>{t("open_layout_editor")}</Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={LIGHT_PURPLE}
                />
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={step3Styles.emptyState}>
            <Ionicons name="business-outline" size={60} color={LIGHT_PURPLE} />
            <Text style={step3Styles.emptyText}>
              {t("enter_floor_count")}
            </Text>
          </View>
        )}
      </View>

      <Modal visible={buildingOpen} transparent animationType="fade">
        <View style={step3Styles.overlay}>
          <Animated.View
            style={[
              step3Styles.modalBox,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <View style={step3Styles.modalHeader}>
              <Text style={step3Styles.sectionTitle}>
                {selectionMode
                  ? `${selectedFloors.length} ${t("selected")}`
                  : t("select_a_floor")}
              </Text>
              {selectionMode && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectionMode(false);
                    setSelectedFloors([]);
                  }}
                >
                  <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                    {t("cancel")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView 
              contentContainerStyle={step3Styles.gridContainer}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={false}
            >
              {floors.map((floor, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    step3Styles.gridCard,
                    selectedFloors.includes(index) && step3Styles.selectedCard,
                  ]}
                  onLongPress={() => handleLongPress(index)}
                  onPress={() => handlePress(index)}
                >
                  {selectionMode && (
                    <View
                      style={[
                        step3Styles.checkCircle,
                        selectedFloors.includes(index) &&
                        step3Styles.checkCircleActive,
                      ]}
                    >
                      {selectedFloors.includes(index) && (
                        <Ionicons name="checkmark" size={12} color="white" />
                      )}
                    </View>
                  )}
                  <Text
                    style={[
                      step3Styles.gridCardTitle,
                      selectedFloors.includes(index) && { color: "#7209B7" },
                    ]}
                  >
                    {t("floor_step")} {floor.floorNo}
                  </Text>
                  <Text style={step3Styles.cardSub}>
                    {floor.rooms.length} {t("rooms")}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {selectionMode ? (
              <View style={step3Styles.selectionFooter}>
                <TouchableOpacity
                  style={step3Styles.smallActionBtn}
                  onPress={() => setSelectedFloors(floors.map((_, i) => i))}
                >
                  <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    step3Styles.smallActionBtn,
                    { backgroundColor: "#FEE2E2" },
                  ]}
                  onPress={deleteSelectedFloors}
                >
                  <Text
                    style={[step3Styles.smallBtnText, { color: "#EF4444" }]}
                  >
                    {t("delete")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={step3Styles.primaryBtn}
                  onPress={() => setBatchModalOpen(true)}
                >
                  <Text style={step3Styles.btnText}>{t("apply_rooms")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>

                <TouchableOpacity
                  style={[step3Styles.primaryBtn, { flex: 1 }]}
                  onPress={addFloorManually}
                >
                  <Text style={step3Styles.btnText}>+ {t("add_floor")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[step3Styles.closeBtn, { flex: 1 }]}
                  onPress={() => setBuildingOpen(false)}
                >
                  <Text style={step3Styles.btnText}>{t("done")}</Text>
                </TouchableOpacity>

              </View>
            )}

            {roomsOpen && selectedFloor !== null && (
              <Animated.View
                style={[
                  step3Styles.roomsScreen,
                  { transform: [{ translateY: roomSlideAnim }] },
                ]}
              >
                <View style={step3Styles.roomsHeader}>
                  <TouchableOpacity
                    onPress={() => {
                      setRoomsOpen(false);
                      setRoomSelectionMode(false);
                      setSelectedRooms([]);
                    }}
                  >
                    <Ionicons
                      name="arrow-back"
                      size={28}
                      color={LIGHT_PURPLE}
                    />
                  </TouchableOpacity>
                  <Text style={step3Styles.headerTitle}>
                    {roomSelectionMode
                      ? `${selectedRooms.length} ${t("selected")}`
                      : `${t("floor_step")} ${floors[selectedFloor].floorNo}`}
                  </Text>
                  {roomSelectionMode && (
                    <TouchableOpacity
                      onPress={() => {
                        setRoomSelectionMode(false);
                        setSelectedRooms([]);
                      }}
                    >
                      <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                        {t("cancel")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {!roomSelectionMode && <View style={{ width: 28 }} />}
                </View>

                <View style={step3Styles.row}>
                  <TextInput
                    placeholder={t("rooms_count")}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    value={roomInput}
                    onChangeText={setRoomInput}
                    style={step3Styles.input}
                  />
                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={generateRoomsForFloor}
                  >
                    <Text style={step3Styles.btnText}>{t("set")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={addRoomManually}
                  >
                    <Ionicons name="add" size={18} color={WHITE} />
                    <Text style={step3Styles.btnText}> {t("add")}</Text>
                  </TouchableOpacity>
                </View>

                <View style={step3Styles.counterBox}>
                  <Text style={step3Styles.counterText}>
                    {t("rooms")}: {currentFloorRooms} | {t("total")} {t("beds")}: {currentFloorBeds}
                  </Text>
                </View>

                <ScrollView 
                  contentContainerStyle={step3Styles.gridContainer}
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={false}
                >
                  {floors[selectedFloor].rooms.map((room, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        step3Styles.gridCard,
                        (selectedRoom === index ||
                          selectedRooms.includes(index)) &&
                        step3Styles.selectedCard,
                      ]}
                      onLongPress={() => handleRoomLongPress(index)}
                      onPress={() => handleRoomPress(index)}
                    >
                      {roomSelectionMode && (
                        <View
                          style={[
                            step3Styles.checkCircle,
                            selectedRooms.includes(index) &&
                            step3Styles.checkCircleActive,
                          ]}
                        >
                          {selectedRooms.includes(index) && (
                            <Ionicons
                              name="checkmark"
                              size={12}
                              color="white"
                            />
                          )}
                        </View>
                      )}
                      <Text
                        style={[
                          step3Styles.gridCardTitle,
                          (selectedRoom === index ||
                            selectedRooms.includes(index)) && {
                            color: "#2F80ED",
                          },
                        ]}
                      >
                        {floors[selectedFloor].floorNo * 100 + room.roomNo}
                      </Text>
                      <Text style={step3Styles.cardSub}>
                        {room.beds} {t("sharing")}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {roomSelectionMode ? (
                  <View style={step3Styles.selectionFooter}>
                    <TouchableOpacity
                      style={step3Styles.smallActionBtn}
                      onPress={() =>
                        setSelectedRooms(
                          floors[selectedFloor].rooms.map((_, i) => i),
                        )
                      }
                    >
                      <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        step3Styles.smallActionBtn,
                        { backgroundColor: "#FEE2E2" },
                      ]}
                      onPress={deleteSelectedRooms}
                    >
                      <Text
                        style={[step3Styles.smallBtnText, { color: "#EF4444" }]}
                      >
                        {t("delete")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={step3Styles.primaryBtn}
                      onPress={() => setRoomBatchModalOpen(true)}
                    >
                      <Text style={step3Styles.btnText}>{t("apply_sharing")}</Text>
                    </TouchableOpacity>
                  </View>
                ) : selectedRoom !== null ? (
                  <View style={step3Styles.sharingBox}>
                    <Text style={step3Styles.sharingTitle}>
                      {t("beds_in_room")} {" "}
                      {floors[selectedFloor].floorNo * 100 +
                        floors[selectedFloor].rooms[selectedRoom].roomNo}
                    </Text>
                    <View style={step3Styles.sharingRow}>
                      <TouchableOpacity onPress={() => updateBeds(-1)}>
                        <Ionicons
                          name="remove-circle"
                          size={48}
                          color="#EF4444"
                        />
                      </TouchableOpacity>
                      <Text style={step3Styles.bedCount}>
                        {floors[selectedFloor].rooms[selectedRoom].beds}
                      </Text>
                      <TouchableOpacity onPress={() => updateBeds(1)}>
                        <Ionicons
                          name="add-circle"
                          size={48}
                          color={LIGHT_PURPLE}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", gap: 10 }}>

                    <TouchableOpacity
                      style={[step3Styles.closeBtn, { width: "100%" }]}
                      onPress={() => setRoomsOpen(false)}
                    >
                      <Text style={step3Styles.btnText}>{t("done")}</Text>
                    </TouchableOpacity>

                  </View>
                )}

                {roomBatchModalOpen && (
                  <View style={step3Styles.batchPopup}>
                    <Text style={step3Styles.popupTitle}>
                      {t("apply_sharing")} {t("to")} {selectedRooms.length} {t("rooms")}
                    </Text>
                    <TextInput
                      placeholder={t("no") || "No."}
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      value={roomInput}
                      onChangeText={setRoomInput}
                      autoFocus
                      style={step3Styles.batchInput}
                    />
                    <View style={step3Styles.row}>
                      <TouchableOpacity
                        style={step3Styles.secondaryBtn}
                        onPress={() => setRoomBatchModalOpen(false)}
                      >
                        <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                        onPress={applyBatchSharing}
                      >
                        <Text style={step3Styles.btnText}>{t("apply")}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </Animated.View>
            )}

            {batchModalOpen && (
              <View style={step3Styles.batchPopup}>
                <Text style={step3Styles.popupTitle}>
                  {t("set")} {t("rooms")} {t("for")} {selectedFloors.length} {t("floors")}
                </Text>
                <TextInput
                  placeholder={t("rooms_per_floor")}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={roomInput}
                  onChangeText={setRoomInput}
                  autoFocus
                  style={step3Styles.batchInput}
                />
                <View style={step3Styles.row}>
                  <TouchableOpacity
                    style={step3Styles.secondaryBtn}
                    onPress={() => setBatchModalOpen(false)}
                  >
                    <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                    onPress={applyBatchRooms}
                  >
                    <Text style={step3Styles.btnText}>{t("apply")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

function ApartmentLayout({ onUpdateFloors }) {
  const { t } = useLanguage();
  const [floorInput, setFloorInput] = useState("");
  const [flatInput, setFlatInput] = useState("");
  const [bhkInput, setBhkInput] = useState("");
  const [floors, setFloors] = useState([]);
  const [buildingOpen, setBuildingOpen] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedFlat, setSelectedFlat] = useState(null);
  const [flatsOpen, setFlatsOpen] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFloors, setSelectedFloors] = useState([]);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const [flatSelectionMode, setFlatSelectionMode] = useState(false);
  const [selectedFlats, setSelectedFlats] = useState([]);
  const [bhkBatchModalOpen, setBhkBatchModalOpen] = useState(false);

  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const flatSlideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    if (buildingOpen) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    } else {
      slideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [buildingOpen, slideAnim]);

  useEffect(() => {
    if (flatsOpen) {
      Animated.timing(flatSlideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      flatSlideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [flatsOpen, flatSlideAnim]);

  const generateFloors = () => {
    const num = parseInt(floorInput);
    if (isNaN(num) || num <= 0) return;
    const capped = Math.min(60, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_floors"));
    }
    setFloors((prevFloors) => {
      const currentCount = prevFloors.length;
      if (capped === currentCount) return prevFloors;
      if (capped > currentCount) {
        const newFloors = Array.from(
          { length: capped - currentCount },
          (_, i) => ({
            floorNo: currentCount + i + 1,
            flats: [],
          }),
        );
        return [...prevFloors, ...newFloors];
      }
      return prevFloors.slice(0, capped);
    });
  };
  const addFloorManually = () => {
    setFloors((prevFloors) => {
      if (prevFloors.length >= 60) {
        Alert.alert(t("limit") || "Limit", t("limit_floors"));
        return prevFloors;
      }

      return [
        ...prevFloors,
        {
          floorNo: prevFloors.length + 1,
          flats: [],
        },
      ];
    });
  };

  const handleLongPress = (index) => {
    setSelectionMode(true);
    setSelectedFloors([index]);
  };
  const handlePress = (index) => {
    if (selectionMode) {
      if (selectedFloors.includes(index)) {
        const next = selectedFloors.filter((i) => i !== index);
        setSelectedFloors(next);
        if (next.length === 0) setSelectionMode(false);
      } else {
        setSelectedFloors([...selectedFloors, index]);
      }
    } else {
      setSelectedFloor(index);
      setSelectedFlat(null);
      setFlatsOpen(true);
    }
  };

  const deleteSelectedFloors = () => {
    Alert.alert(t("delete") + " " + t("floors"), t("delete_floors_confirm").replace("{count}", selectedFloors.length), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => {
          const remaining = floors.filter(
            (_, idx) => !selectedFloors.includes(idx),
          );
          setFloors(remaining.map((f, i) => ({ ...f, floorNo: i + 1 })));
          setSelectionMode(false);
          setSelectedFloors([]);
        },
      },
    ]);
  };

  const applyBatchFlats = () => {
    const num = parseInt(flatInput);
    if (isNaN(num) || num <= 0) return;
    const capped = Math.min(20, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_flats"));
    }
    const updated = [...floors];
    selectedFloors.forEach((idx) => {
      updated[idx].flats = Array.from({ length: capped }, (_, i) => ({
        flatNo: i + 1,
        bhk: 1,
      }));
    });
    setFloors(updated);
    setFlatInput("");
    setBatchModalOpen(false);
    setSelectionMode(false);
    setSelectedFloors([]);
  };

  const addFlatManually = () => {
    if (selectedFloor === null) return;
    const updated = [...floors];
    const currentFlats = updated[selectedFloor].flats;
    if (currentFlats.length >= 20) {
      Alert.alert(t("limit") || "Limit", t("limit_flats"));
      return;
    }
    const newFlat = { flatNo: currentFlats.length + 1, bhk: 1 };
    updated[selectedFloor].flats = [...currentFlats, newFlat];
    setFloors(updated);
  };

  const handleFlatLongPress = (index) => {
    setFlatSelectionMode(true);
    setSelectedFlats([index]);
  };
  const handleFlatPress = (index) => {
    if (flatSelectionMode) {
      if (selectedFlats.includes(index)) {
        const next = selectedFlats.filter((i) => i !== index);
        setSelectedFlats(next);
        if (next.length === 0) setFlatSelectionMode(false);
      } else {
        setSelectedFlats([...selectedFlats, index]);
      }
    } else {
      setSelectedFlat(selectedFlat === index ? null : index);
    }
  };

  const deleteSelectedFlats = () => {
    Alert.alert(t("delete") + " " + t("flats"), t("delete_flats_confirm").replace("{count}", selectedFlats.length), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => {
          const updated = [...floors];
          const remainingFlats = updated[selectedFloor].flats.filter(
            (_, idx) => !selectedFlats.includes(idx),
          );
          updated[selectedFloor].flats = remainingFlats.map((r, i) => ({
            ...r,
            flatNo: i + 1,
          }));
          setFloors(updated);
          setFlatSelectionMode(false);
          setSelectedFlats([]);
        },
      },
    ]);
  };

  const applyBatchBhk = () => {
    const num = parseInt(bhkInput);
    if (isNaN(num) || num <= 0) return;
    const updated = [...floors];
    selectedFlats.forEach((idx) => {
      updated[selectedFloor].flats[idx].bhk = Math.min(6, Math.max(1, num));
    });
    setFloors(updated);
    setBhkInput("");
    setBhkBatchModalOpen(false);
    setFlatSelectionMode(false);
    setSelectedFlats([]);
  };

  const updateBhk = (change) => {
    const updated = [...floors];
    const flat = updated[selectedFloor].flats[selectedFlat];
    flat.bhk = Math.max(1, Math.min(6, flat.bhk + change));
    setFloors(updated);
  };

  const generateFlatsForFloor = () => {
    const num = parseInt(flatInput);
    if (isNaN(num) || num <= 0 || selectedFloor === null) return;
    const capped = Math.min(20, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_flats"));
    }
    const updated = [...floors];
    updated[selectedFloor].flats = Array.from({ length: capped }, (_, i) => ({
      flatNo: i + 1,
      bhk: 1,
    }));
    setFloors(updated);
    setFlatInput("");
  };

  const totalFlatsCount = floors.reduce((acc, f) => acc + f.flats.length, 0);

  useEffect(() => {
    if (typeof onUpdateFloors === "function") {
      onUpdateFloors(floors);
    }
  }, [floors, onUpdateFloors]);

  return (
    <View style={step3Styles.container}>
      <View
        style={{ paddingBottom: 40 }}
      >
        <View style={step3Styles.row}>
          <TextInput
            placeholder={t("no_of_floors")}
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            value={floorInput}
            onChangeText={setFloorInput}
            style={step3Styles.input}
          />
          <TouchableOpacity
            style={step3Styles.setBtn}
            onPress={() => {
              Keyboard.dismiss();
              generateFloors();
            }}
          >
            <Text style={step3Styles.btnText}>
              {floors.length > 0 ? t("update") : t("set")}
            </Text>
          </TouchableOpacity>
        </View>

        {floors.length > 0 ? (
          <View style={step3Styles.centerContainer}>
            <TouchableOpacity
              style={step3Styles.buildingBox}
              onPress={() => setBuildingOpen(true)}
              activeOpacity={0.9}
            >
              <View style={step3Styles.iconCircle}>
                <Ionicons name="business" size={50} color="#7209B7" />
              </View>
              <Text style={step3Styles.buildingText}>{t("configure_building")}</Text>
              <Text style={step3Styles.buildingSubText}>
                {floors.length} {t("floors")} • {totalFlatsCount} {t("flats")} {t("total") || "total"}
              </Text>
              <View style={step3Styles.manageBadge}>
                <Text style={step3Styles.manageText}>{t("open_layout_editor")}</Text>
                <Ionicons name="chevron-forward" size={16} color="#7209B7" />
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={step3Styles.emptyState}>
            <Ionicons name="business-outline" size={60} color="#D1D5DB" />
            <Text style={step3Styles.emptyText}>
              {t("enter_floor_count")}
            </Text>
          </View>
        )}
      </View>

      <Modal visible={buildingOpen} transparent animationType="fade">
        <View style={step3Styles.overlay}>
          <Animated.View
            style={[
              step3Styles.modalBox,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <View style={step3Styles.modalHeader}>
              <Text style={step3Styles.sectionTitle}>
                {selectionMode
                  ? `${selectedFloors.length} ${t("selected")}`
                  : t("select_a_floor")}
              </Text>
              {selectionMode && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectionMode(false);
                    setSelectedFloors([]);
                  }}
                >
                  <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                    {t("cancel")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView 
              contentContainerStyle={step3Styles.gridContainer}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={false}
            >
              {floors.map((floor, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    step3Styles.gridCard,
                    selectedFloors.includes(index) && step3Styles.selectedCard,
                  ]}
                  onLongPress={() => handleLongPress(index)}
                  onPress={() => handlePress(index)}
                >
                  {selectionMode && (
                    <View
                      style={[
                        step3Styles.checkCircle,
                        selectedFloors.includes(index) &&
                        step3Styles.checkCircleActive,
                      ]}
                    >
                      {selectedFloors.includes(index) && (
                        <Ionicons name="checkmark" size={12} color="white" />
                      )}
                    </View>
                  )}
                  <Text
                    style={[
                      step3Styles.gridCardTitle,
                      selectedFloors.includes(index) && { color: "#7209B7" },
                    ]}
                  >
                    {t("floor_step")} {floor.floorNo}
                  </Text>
                  <Text style={step3Styles.cardSub}>
                    {floor.flats.length} {t("flats")}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {selectionMode ? (
              <View style={step3Styles.selectionFooter}>
                <TouchableOpacity
                  style={step3Styles.smallActionBtn}
                  onPress={() => setSelectedFloors(floors.map((_, i) => i))}
                >
                  <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    step3Styles.smallActionBtn,
                    { backgroundColor: "#FEE2E2" },
                  ]}
                  onPress={deleteSelectedFloors}
                >
                  <Text
                    style={[step3Styles.smallBtnText, { color: "#EF4444" }]}
                  >
                    {t("delete")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={step3Styles.primaryBtn}
                  onPress={() => setBatchModalOpen(true)}
                >
                  <Text style={step3Styles.btnText}>{t("apply_flats")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>

                <TouchableOpacity
                  style={[step3Styles.primaryBtn, { flex: 1 }]}
                  onPress={addFloorManually}
                >
                  <Text style={step3Styles.btnText}>+ {t("add_floor")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[step3Styles.closeBtn, { flex: 1 }]}
                  onPress={() => setBuildingOpen(false)}
                >
                  <Text style={step3Styles.btnText}>{t("done")}</Text>
                </TouchableOpacity>

              </View>
            )}

            {flatsOpen && selectedFloor !== null && (
              <Animated.View
                style={[
                  step3Styles.roomsScreen,
                  { transform: [{ translateY: flatSlideAnim }] },
                ]}
              >
                <View style={step3Styles.roomsHeader}>
                  <TouchableOpacity
                    onPress={() => {
                      setFlatsOpen(false);
                      setFlatSelectionMode(false);
                      setSelectedFlats([]);
                    }}
                  >
                    <Ionicons
                      name="arrow-back"
                      size={28}
                      color={LIGHT_PURPLE}
                    />
                  </TouchableOpacity>
                  <Text style={step3Styles.headerTitle}>
                    {flatSelectionMode
                      ? `${selectedFlats.length} ${t("selected")}`
                      : `${t("floor_step")} ${floors[selectedFloor].floorNo}`}
                  </Text>
                  {flatSelectionMode && (
                    <TouchableOpacity
                      onPress={() => {
                        setFlatSelectionMode(false);
                        setSelectedFlats([]);
                      }}
                    >
                      <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                        {t("cancel")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {!flatSelectionMode && <View style={{ width: 28 }} />}
                </View>

                <View style={step3Styles.row}>
                  <TextInput
                    placeholder={t("flats_count")}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    value={flatInput}
                    onChangeText={setFlatInput}
                    style={step3Styles.input}
                  />
                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={generateFlatsForFloor}
                  >
                    <Text style={step3Styles.btnText}>{t("set")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={addFlatManually}
                  >
                    <Ionicons name="add" size={18} color={WHITE} />
                    <Text style={step3Styles.btnText}> {t("add")}</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView 
                  contentContainerStyle={step3Styles.gridContainer}
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={false}
                >
                  {floors[selectedFloor].flats.map((flat, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        step3Styles.gridCard,
                        (selectedFlat === index ||
                          selectedFlats.includes(index)) &&
                        step3Styles.selectedCard,
                      ]}
                      onLongPress={() => handleFlatLongPress(index)}
                      onPress={() => handleFlatPress(index)}
                    >
                      {flatSelectionMode && (
                        <View
                          style={[
                            step3Styles.checkCircle,
                            selectedFlats.includes(index) &&
                            step3Styles.checkCircleActive,
                          ]}
                        >
                          {selectedFlats.includes(index) && (
                            <Ionicons
                              name="checkmark"
                              size={12}
                              color="white"
                            />
                          )}
                        </View>
                      )}
                      <Text
                        style={[
                          step3Styles.gridCardTitle,
                          (selectedFlat === index ||
                            selectedFlats.includes(index)) && {
                            color: "#7209B7",
                          },
                        ]}
                      >
                        {floors[selectedFloor].floorNo * 100 + flat.flatNo}
                      </Text>
                      <Text style={step3Styles.cardSub}>{flat.bhk} BHK</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {flatSelectionMode ? (
                  <View style={step3Styles.selectionFooter}>
                    <TouchableOpacity
                      style={step3Styles.smallActionBtn}
                      onPress={() =>
                        setSelectedFlats(
                          floors[selectedFloor].flats.map((_, i) => i),
                        )
                      }
                    >
                      <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        step3Styles.smallActionBtn,
                        { backgroundColor: "#FEE2E2" },
                      ]}
                      onPress={deleteSelectedFlats}
                    >
                      <Text
                        style={[step3Styles.smallBtnText, { color: "#EF4444" }]}
                      >
                        {t("delete")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={step3Styles.primaryBtn}
                      onPress={() => setBhkBatchModalOpen(true)}
                    >
                      <Text style={step3Styles.btnText}>{t("apply_bhk")}</Text>
                    </TouchableOpacity>
                  </View>
                ) : selectedFlat !== null ? (
                  <View style={step3Styles.sharingBox}>
                    <Text style={step3Styles.sharingTitle}>
                      {t("bhk_for_flat")} {" "}
                      {floors[selectedFloor].floorNo * 100 +
                        floors[selectedFloor].flats[selectedFlat].flatNo}
                    </Text>
                    <View style={step3Styles.sharingRow}>
                      <TouchableOpacity onPress={() => updateBhk(-1)}>
                        <Ionicons
                          name="remove-circle"
                          size={48}
                          color="#EF4444"
                        />
                      </TouchableOpacity>
                      <Text style={step3Styles.bedCount}>
                        {floors[selectedFloor].flats[selectedFlat].bhk}
                      </Text>
                      <TouchableOpacity onPress={() => updateBhk(1)}>
                        <Ionicons
                          name="add-circle"
                          size={48}
                          color={LIGHT_PURPLE}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <TouchableOpacity
                      style={[step3Styles.closeBtn, { width: "100%" }]}
                      onPress={() => setFlatsOpen(false)}
                    >
                      <Text style={step3Styles.btnText}>{t("done")}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {bhkBatchModalOpen && (
                  <View style={step3Styles.batchPopup}>
                    <Text style={step3Styles.popupTitle}>
                      {t("apply_bhk")} {t("to")} {selectedFlats.length} {t("flats")}
                    </Text>
                    <TextInput
                      placeholder={t("no") || "No."}
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      value={bhkInput}
                      onChangeText={setBhkInput}
                      autoFocus
                      style={step3Styles.batchInput}
                    />
                    <View style={step3Styles.row}>
                      <TouchableOpacity
                        style={step3Styles.secondaryBtn}
                        onPress={() => setBhkBatchModalOpen(false)}
                      >
                        <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                        onPress={applyBatchBhk}
                      >
                        <Text style={step3Styles.btnText}>{t("apply")}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </Animated.View>
            )}

            {batchModalOpen && (
              <View style={step3Styles.batchPopup}>
                <Text style={step3Styles.popupTitle}>
                  {t("set")} {t("flats")} {t("for")} {selectedFloors.length} {t("floors")}
                </Text>
                <TextInput
                  placeholder={t("flats_per_floor")}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={flatInput}
                  onChangeText={setFlatInput}
                  autoFocus
                  style={step3Styles.batchInput}
                />
                <View style={step3Styles.row}>
                  <TouchableOpacity
                    style={step3Styles.secondaryBtn}
                    onPress={() => setBatchModalOpen(false)}
                  >
                    <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                    onPress={applyBatchFlats}
                  >
                    <Text style={step3Styles.btnText}>{t("apply")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

function CommercialLayout({ onUpdateFloors }) {
  const { t } = useLanguage();
  const [floorInput, setFloorInput] = useState("");
  const [floors, setFloors] = useState([]);
  const [buildingOpen, setBuildingOpen] = useState(false);

  const [sectionSelectionMode, setSectionSelectionMode] = useState(false);
  const [selectedSections, setSelectedSections] = useState([]);




  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  const sectionSlideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);

  const [selectedFloors, setSelectedFloors] = useState([]);
  const [areaBatchModalOpen, setAreaBatchModalOpen] = useState(false);
  const [areaInput, setAreaInput] = useState("");


  const [sectionOpen, setSectionOpen] = useState(false);
  const [sectionInput, setSectionInput] = useState("");
  const [selectedSection, setSelectedSection] = useState(null);


  const [sectionBatchModalOpen, setSectionBatchModalOpen] = useState(false);

  const [areaPopupOpen, setAreaPopupOpen] = useState(false);


  useEffect(() => {
    if (buildingOpen) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    } else {
      slideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [buildingOpen, slideAnim]);




  useEffect(() => {
    if (sectionOpen) {
      Animated.timing(sectionSlideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      sectionSlideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [sectionOpen]);

  const handleSectionLongPress = (index) => {
    setSectionSelectionMode(true);
    setSelectedSections([index]);
  };

  const handleSectionPress = (index) => {
    if (sectionSelectionMode) {
      if (selectedSections.includes(index)) {
        const next = selectedSections.filter(i => i !== index);
        setSelectedSections(next);
        if (next.length === 0) setSectionSelectionMode(false);
      } else {
        setSelectedSections([...selectedSections, index]);
      }
    } else {
      setSelectedSection(index);
      setAreaInput("");
      setAreaPopupOpen(true);
    }
  };



  const addSectionManually = () => {
    if (selectedFloor === null) return;

    const updated = [...floors];
    const currentSections = updated[selectedFloor].sections;

    if (currentSections.length >= 20) {
      Alert.alert(t("limit") || "Limit", t("limit_sections"));
      return;
    }

    const newSection = {
      sectionNo: currentSections.length + 1,
      area: null,
    };

    updated[selectedFloor].sections = [...currentSections, newSection];

    setFloors(updated);
  };


  const generateFloors = () => {
    const num = parseInt(floorInput);
    if (isNaN(num) || num <= 0) return;
    const capped = Math.min(60, num);
    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_floors"));
    }
    setFloors((prevFloors) => {
      const currentCount = prevFloors.length;
      if (capped === currentCount) return prevFloors;
      if (capped > currentCount) {
        const newFloors = Array.from(
          { length: capped - currentCount },
          (_, i) => ({
            floorNo: currentCount + i + 1,
            sections: [], // NEW
          }),
        );
        return [...prevFloors, ...newFloors];
      }
      return prevFloors.slice(0, capped);
    });
  };







  const addFloorManually = () => {
    setFloors((prevFloors) => {
      if (prevFloors.length >= 60) {
        Alert.alert(t("limit") || "Limit", t("limit_floors"));
        return prevFloors;
      }

      return [
        ...prevFloors,
        {
          floorNo: prevFloors.length + 1,
          sections: [],
        },
      ];
    });
  };




  const generateSectionsForFloor = () => {
    const num = parseInt(sectionInput);
    if (isNaN(num) || num <= 0 || selectedFloor === null) return;

    const capped = Math.min(20, num);

    if (capped !== num) {
      Alert.alert(t("limit") || "Limit", t("limit_sections"));
    }

    const updated = [...floors];

    updated[selectedFloor].sections = Array.from({ length: capped }, (_, i) => ({
      sectionNo: i + 1,
      area: null,
    }));

    setFloors(updated);
    setSectionInput("");
  };



  const configuredCount = floors.reduce(
    (sum, floor) => sum + (floor.sections ? floor.sections.length : 0),
    0
  );

  const handleLongPress = (index) => {
    setSelectionMode(true);
    setSelectedFloors([index]);
  };

  const handlePress = (index) => {
    if (selectionMode) {
      if (selectedFloors.includes(index)) {
        const next = selectedFloors.filter((i) => i !== index);
        setSelectedFloors(next);
        if (next.length === 0) setSelectionMode(false);
      } else {
        setSelectedFloors([...selectedFloors, index]);
      }
    } else {
      setSelectedFloor(index);
      setSectionOpen(true);
    }
  };

  const deleteSelectedFloors = () => {
    Alert.alert(t("delete") + " " + t("floors"), t("delete_floors_confirm").replace("{count}", selectedFloors.length), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: () => {
          const remaining = floors.filter(
            (_, idx) => !selectedFloors.includes(idx),
          );
          setFloors(remaining.map((f, i) => ({ ...f, floorNo: i + 1 })));
          setSelectionMode(false);
          setSelectedFloors([]);
        },
      },
    ]);
  };

  const applyBatchArea = () => {
    Alert.alert(
      t("not_available") || "Not Available",
      t("area_inside_sections") || "Area must be applied inside sections, not floors."
    );
    setAreaBatchModalOpen(false);
  };

  const applyBatchAreaToSections = () => {
    const num = parseInt(areaInput);

    if (isNaN(num) || num <= 0) return;

    const updated = [...floors];

    selectedSections.forEach((secIndex) => {
      updated[selectedFloor].sections[secIndex].area = num;
    });

    setFloors(updated);
    setAreaBatchModalOpen(false);
    setAreaInput("");
    setSelectedSections([]);
    setSectionSelectionMode(false);
  };

  const applyBatchSections = () => {
    const num = parseInt(sectionInput);

    if (isNaN(num) || num <= 0) return;

    const capped = Math.min(20, num);

    const updated = [...floors];

    selectedFloors.forEach((floorIndex) => {
      updated[floorIndex].sections = Array.from({ length: capped }, (_, i) => ({
        sectionNo: i + 1,
        area: null,
      }));
    });

    setFloors(updated);

    setSectionBatchModalOpen(false);
    setSectionInput("");
    setSelectionMode(false);
    setSelectedFloors([]);
  };



  useEffect(() => {
    if (typeof onUpdateFloors === "function") {
      onUpdateFloors(floors);
    }
  }, [floors, onUpdateFloors]);


  return (
    <View style={step3Styles.container}>
      <View
        style={{ paddingBottom: 40 }}
      >
        <View style={step3Styles.row}>
          <TextInput
            placeholder={t("no_of_floors")}
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            value={floorInput}
            onChangeText={setFloorInput}
            style={step3Styles.input}
          />
          <TouchableOpacity style={step3Styles.setBtn} onPress={generateFloors}>
            <Text style={step3Styles.btnText}>
              {floors.length > 0 ? t("update") : t("set")}
            </Text>
          </TouchableOpacity>
        </View>

        {floors.length > 0 ? (
          <View style={step3Styles.centerContainer}>
            <TouchableOpacity
              style={step3Styles.buildingBox}
              onPress={() => setBuildingOpen(true)}
              activeOpacity={0.9}
            >
              <View style={step3Styles.iconCircle}>
                <Ionicons name="business" size={50} color="#7209B7" />
              </View>
              <Text style={step3Styles.buildingText}>{t("configure_building")}</Text>
              <Text style={step3Styles.buildingSubText}>
                {floors.length} {t("floors")} • {configuredCount} {t("configured") || "Configured"}
              </Text>
              <View style={step3Styles.manageBadge}>
                <Text style={step3Styles.manageText}>{t("open_layout_editor")}</Text>
                <Ionicons name="chevron-forward" size={16} color="#7209B7" />
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={step3Styles.emptyState}>
            <Ionicons name="business-outline" size={60} color="#D1D5DB" />
            <Text style={step3Styles.emptyText}>
              {t("enter_floor_count")}
            </Text>
          </View>
        )}
      </View>

      <Modal visible={buildingOpen} transparent animationType="fade">
        <View style={step3Styles.overlay}>
          <Animated.View
            style={[
              step3Styles.modalBox,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <View style={step3Styles.modalHeader}>
              <Text style={step3Styles.sectionTitle}>
                {selectionMode
                  ? `${selectedFloors.length} ${t("selected")}`
                  : t("select_a_floor")}
              </Text>
              {selectionMode && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectionMode(false);
                    setSelectedFloors([]);
                  }}
                >
                  <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                    {t("cancel")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView 
              contentContainerStyle={step3Styles.gridContainer}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={false}
            >
              {floors.map((floor, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    step3Styles.gridCard,
                    selectedFloors.includes(index) && step3Styles.selectedCard,
                  ]}
                  onLongPress={() => handleLongPress(index)}
                  onPress={() => handlePress(index)}
                >
                  {selectionMode && (
                    <View
                      style={[
                        step3Styles.checkCircle,
                        selectedFloors.includes(index) &&
                        step3Styles.checkCircleActive,
                      ]}
                    >
                      {selectedFloors.includes(index) && (
                        <Ionicons name="checkmark" size={12} color="white" />
                      )}
                    </View>
                  )}
                  <Text
                    style={[
                      step3Styles.gridCardTitle,
                      selectedFloors.includes(index) && { color: "#7209B7" },
                    ]}
                  >
                    {t("floor_step")} {floor.floorNo}
                  </Text>
                  <Text style={step3Styles.cardSub}>
                    {floor.sections?.length || 0} {t("sections") || "Sections"}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {selectionMode ? (
              <View style={step3Styles.selectionFooter}>
                <TouchableOpacity
                  style={step3Styles.smallActionBtn}
                  onPress={() => setSelectedFloors(floors.map((_, i) => i))}
                >
                  <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    step3Styles.smallActionBtn,
                    { backgroundColor: "#FEE2E2" },
                  ]}
                  onPress={deleteSelectedFloors}
                >
                  <Text
                    style={[step3Styles.smallBtnText, { color: "#EF4444" }]}
                  >
                    {t("delete")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={step3Styles.primaryBtn}
                  onPress={() => setSectionBatchModalOpen(true)}
                >
                  <Text style={step3Styles.btnText}>{t("apply_sections")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>

                <TouchableOpacity
                  style={[step3Styles.primaryBtn, { flex: 1 }]}
                  onPress={addFloorManually}
                >
                  <Text style={step3Styles.btnText}>+ {t("add_floor")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[step3Styles.closeBtn, { flex: 1 }]}
                  onPress={() => setBuildingOpen(false)}
                >
                  <Text style={step3Styles.btnText}>{t("done")}</Text>
                </TouchableOpacity>

              </View>
            )}




            {sectionOpen && selectedFloor !== null && (
              <Animated.View
                style={[
                  step3Styles.roomsScreen,
                  { transform: [{ translateY: sectionSlideAnim }] },
                ]}
              >
                <View style={step3Styles.roomsHeader}>
                  <TouchableOpacity onPress={() => setSectionOpen(false)}>
                    <Ionicons name="arrow-back" size={28} color={LIGHT_PURPLE} />
                  </TouchableOpacity>
                  {/* /// */}
                  <Text style={step3Styles.headerTitle}>
                    {sectionSelectionMode
                      ? `${selectedSections.length} ${t("selected")}`
                      : `${t("floor_step")} ${floors[selectedFloor].floorNo}`}
                  </Text>
                  {sectionSelectionMode && (
                    <TouchableOpacity
                      onPress={() => {
                        setSectionSelectionMode(false);
                        setSelectedSections([]);
                      }}
                    >
                      <Text style={{ color: "#EF4444", fontWeight: "bold" }}>
                        {t("cancel")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <View style={{ width: 28 }} />
                </View>

                <View style={step3Styles.row}>
                  <TextInput
                    placeholder={t("no_of_sections") || "No. of Sections"}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    value={sectionInput}
                    onChangeText={setSectionInput}
                    style={[step3Styles.input, step3Styles.inputCompact]}
                  />

                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={generateSectionsForFloor}
                  >
                    <Text style={step3Styles.btnText}>{t("set")}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={step3Styles.setBtn}
                    onPress={addSectionManually}
                  >
                    <Ionicons name="add" size={18} color={WHITE} />
                    <Text style={step3Styles.btnText}> {t("add")}</Text>
                  </TouchableOpacity>
                </View>





                <ScrollView 
                  contentContainerStyle={step3Styles.gridContainer}
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={false}
                >
                  {floors[selectedFloor].sections?.map((section, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        step3Styles.gridCard,
                        selectedSections.includes(index) && step3Styles.selectedCard
                      ]}
                      onLongPress={() => handleSectionLongPress(index)}
                      onPress={() => handleSectionPress(index)}
                    >
                      {sectionSelectionMode && (
                        <View
                          style={[
                            step3Styles.checkCircle,
                            selectedSections.includes(index) &&
                            step3Styles.checkCircleActive,
                          ]}
                        >
                          {selectedSections.includes(index) && (
                            <Ionicons name="checkmark" size={12} color="white" />
                          )}
                        </View>
                      )}
                      <Text style={step3Styles.gridCardTitle}>
                        {t("section") || "Section"} {section.sectionNo}
                      </Text>

                      <Text style={step3Styles.cardSub}>
                        {section.area ? `${section.area} sq.ft` : t("no_area") || "No area"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {sectionSelectionMode ? (
                  <View style={step3Styles.selectionFooter}>

                    {/* ALL */}
                    <TouchableOpacity
                      style={step3Styles.smallActionBtn}
                      onPress={() =>
                        setSelectedSections(
                          floors[selectedFloor].sections.map((_, i) => i)
                        )
                      }
                    >
                      <Text style={step3Styles.smallBtnText}>{t("all")}</Text>
                    </TouchableOpacity>

                    {/* DELETE */}
                    <TouchableOpacity
                      style={[
                        step3Styles.smallActionBtn,
                        { backgroundColor: "#FEE2E2" },
                      ]}
                      onPress={() => {
                        Alert.alert(t("delete") + " " + (t("sections") || "Sections"), (t("delete_sections_confirm") || `Delete ${selectedSections.length} section(s)?`), [
                          { text: t("cancel"), style: "cancel" },
                          {
                            text: t("delete"),
                            style: "destructive",
                            onPress: () => {
                              const updated = [...floors];
                              const remaining = updated[selectedFloor].sections.filter(
                                (_, idx) => !selectedSections.includes(idx)
                              );

                              updated[selectedFloor].sections = remaining.map((s, i) => ({
                                ...s,
                                sectionNo: i + 1,
                              }));

                              setFloors(updated);
                              setSelectedSections([]);
                              setSectionSelectionMode(false);
                            },
                          },
                        ]);
                      }}
                    >
                      <Text style={[step3Styles.smallBtnText, { color: "#EF4444" }]}>
                        {t("delete")}
                      </Text>
                    </TouchableOpacity>

                    {/* ✅ ADD THIS (IMPORTANT) */}
                    <TouchableOpacity
                      style={step3Styles.primaryBtn}
                      onPress={() => setAreaBatchModalOpen(true)}
                    >
                      <Text style={step3Styles.btnText}>{t("apply_area") || "Apply Area"}</Text>
                    </TouchableOpacity>

                  </View>
                ) : (

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <TouchableOpacity
                      style={[step3Styles.closeBtn, { width: "100%" }]}
                      onPress={() => setSectionOpen(false)}
                    >
                      <Text style={step3Styles.btnText}>{t("done")}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </Animated.View>
            )}





            {areaBatchModalOpen && (
              <View style={step3Styles.batchPopup}>
                <Text style={step3Styles.popupTitle}>
                  {t("apply_area") || "Apply Area"} {t("to")} {selectedSections.length} {t("sections") || "Sections"}
                </Text>
                <TextInput
                  placeholder="sq.ft"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={areaInput}
                  onChangeText={setAreaInput}
                  autoFocus
                  style={step3Styles.batchInput}
                />
                <View style={step3Styles.row}>
                  <TouchableOpacity
                    style={step3Styles.secondaryBtn}
                    onPress={() => setAreaBatchModalOpen(false)}
                  >
                    <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                    onPress={applyBatchAreaToSections}
                  >
                    <Text style={step3Styles.btnText}>{t("apply")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}


            {sectionBatchModalOpen && (
              <View style={step3Styles.batchPopup}>
                <Text style={step3Styles.popupTitle}>
                  {t("apply_sections") || "Apply Sections"} {t("to")} {selectedFloors.length} {t("floors")}
                </Text>

                <TextInput
                  placeholder={t("no_of_sections") || "No. of Sections"}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={sectionInput}
                  onChangeText={setSectionInput}
                  autoFocus
                  style={step3Styles.batchInput}
                />

                <View style={step3Styles.row}>
                  <TouchableOpacity
                    style={step3Styles.secondaryBtn}
                    onPress={() => setSectionBatchModalOpen(false)}
                  >
                    <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                    onPress={applyBatchSections}
                  >
                    <Text style={step3Styles.btnText}>{t("apply")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}






            {areaPopupOpen && selectedFloor !== null && selectedSection !== null && (
              <View style={step3Styles.batchPopup}>
                <Text style={step3Styles.popupTitle}>
                  {t("enter_area") || "Enter Area"} {t("for")} {t("section")} {selectedSection + 1}
                </Text>

                <TextInput
                  placeholder="sq.ft"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={areaInput}
                  onChangeText={setAreaInput}
                  autoFocus
                  style={step3Styles.batchInput}
                />

                <View style={step3Styles.row}>
                  <TouchableOpacity
                    style={step3Styles.secondaryBtn}
                    onPress={() => {
                      setAreaPopupOpen(false);
                      setAreaInput("");
                      setSelectedSection(null);
                    }}
                  >
                    <Text style={step3Styles.secondaryBtnText}>{t("cancel")}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[step3Styles.primaryBtn, { marginLeft: 10 }]}
                    onPress={() => {
                      const num = parseInt(areaInput);

                      if (isNaN(num) || num <= 0) return;

                      const updated = [...floors];

                      updated[selectedFloor].sections[selectedSection].area = num;

                      setFloors(updated);

                      setAreaPopupOpen(false);
                      setAreaInput("");
                    }}
                  >
                    <Text style={step3Styles.btnText}>{t("save") || "Save"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}


          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const step3Styles = StyleSheet.create({
  card: {
    backgroundColor: WHITE,
    padding: 16,
    borderRadius: 12,
    marginBottom: 15,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 6,
    color: NAVY,
  },
  cardText: {
    fontSize: 14,
    color: GRAY,
  },
  container: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  row: { flexDirection: "row", marginBottom: 20 },
  input: {
    flex: 1,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: NAVY,
  },
  setBtn: {
    backgroundColor: LIGHT_PURPLE,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 12,
    marginLeft: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  btnText: { color: WHITE, fontWeight: "600" },
  centerContainer: {
    marginVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingBox: {
    backgroundColor: WHITE,
    width: "100%",
    paddingVertical: 40,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
    shadowColor: LIGHT_PURPLE,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: LIGHT_GRAY,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  buildingText: { color: NAVY, fontWeight: "800", fontSize: 22 },
  buildingSubText: { color: GRAY, fontSize: 14, marginTop: 8 },
  manageBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: LIGHT_GRAY,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 25,
  },
  manageText: {
    color: LIGHT_PURPLE,
    fontWeight: "bold",
    fontSize: 14,
    marginRight: 4,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: "center",
    backgroundColor: LIGHT_GRAY,
    borderRadius: 24,
    borderStyle: "dashed",
    borderWidth: 2,
    borderColor: DOT_INACTIVE,
    marginBottom: 20,
  },
  emptyText: {
    color: GRAY,
    marginTop: 15,
    fontSize: 14,
    fontWeight: "500",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalBox: {
    backgroundColor: LIGHT_GRAY,
    padding: 24,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    height: "92%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    alignItems: "center",
  },
  sectionTitle: { color: NAVY, fontSize: 20, fontWeight: "bold" },
  gridContainer: { flexDirection: "row", flexWrap: "wrap", paddingBottom: 20 },
  gridCard: {
    backgroundColor: WHITE,
    width: "30%",
    margin: "1.5%",
    borderRadius: 16,
    paddingVertical: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  selectedCard: {
    borderColor: LIGHT_PURPLE,
    borderWidth: 2,
    backgroundColor: LIGHT_GRAY,
  },
  gridCardTitle: { color: NAVY, fontWeight: "600", fontSize: 14 },
  cardSub: { color: GRAY, fontSize: 11, marginTop: 4 },
  roomsScreen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: LIGHT_GRAY,
    padding: 24,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  roomsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    alignItems: "center",
  },
  headerTitle: { color: NAVY, fontSize: 18, fontWeight: "bold" },
  counterBox: {
    backgroundColor: WHITE,
    padding: 12,
    borderRadius: 12,
    marginBottom: 15,
    alignItems: "center",
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  counterText: { color: LIGHT_PURPLE, fontWeight: "700" },
  closeBtn: {
    backgroundColor: LIGHT_PURPLE,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    flex: 1
  },
  sharingBox: {
    backgroundColor: WHITE,
    padding: 20,
    borderRadius: 20,
    marginTop: 10,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  sharingTitle: {
    color: GRAY,
    marginBottom: 10,
    textAlign: "center",
    fontWeight: "500",
  },
  sharingRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  bedCount: {
    color: NAVY,
    fontSize: 36,
    fontWeight: "bold",
    marginHorizontal: 30,
  },
  checkCircle: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
    justifyContent: "center",
    alignItems: "center",
  },
  checkCircleActive: {
    backgroundColor: LIGHT_PURPLE,
    borderColor: LIGHT_PURPLE,
  },
  selectionFooter: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
    alignItems: "center",
  },
  smallActionBtn: {
    backgroundColor: WHITE,
    padding: 16,
    borderRadius: 14,
    width: 75,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: LIGHT_PURPLE,
  },
  smallBtnText: { color: LIGHT_PURPLE, fontWeight: "700", fontSize: 12 },
  primaryBtn: {
    backgroundColor: LIGHT_PURPLE,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    flex: 1,
  },
  secondaryBtn: {
    backgroundColor: WHITE,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    flex: 1,
    borderWidth: 1.5,
    borderColor: LIGHT_PURPLE,
  },
  secondaryBtnText: { color: LIGHT_PURPLE, fontWeight: "600" },
  batchPopup: {
    backgroundColor: WHITE,
    padding: 25,
    borderRadius: 25,
    position: "absolute",
    bottom: 20,
    left: 10,
    right: 10,
    elevation: 20,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  popupTitle: {
    color: LIGHT_PURPLE,
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 15,
    textAlign: "center",
  },
  batchInput: {
    backgroundColor: LIGHT_GRAY,
    padding: 15,
    borderRadius: 12,
    color: NAVY,
    marginBottom: 15,
    textAlign: "center",
    fontSize: 24,
    fontWeight: "bold",
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  inputCompact: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    fontSize: 14,
    height: 40,
    borderRadius: 8,
    width: "60%",
    alignSelf: "center",
    marginBottom: 8,
  },
});
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F3F4F6", // Light gray background
    paddingTop: Platform.OS === "ios" ? 10 : 30, // Responsive padding
  },
  card: {
    maxWidth: 720,
    width: Dimensions.get("window").width - 30,
    alignSelf: "center",
    backgroundColor: WHITE,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 10,
    marginVertical: 10,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 8,
    color: LIGHT_PURPLE,
  },
  input: {
    color: "black",
    fontSize: 16,
    paddingVertical: 12, // Increased vertical padding for taller text boxes
  },
  inputError: { borderColor: "#dc2626", borderWidth: 2 },
  errorText: {
    color: "#dc2626",
    fontSize: 12,
    marginBottom: 10,
    marginTop: -3,
  },
  btnDisabled: { backgroundColor: LIGHT_PURPLE, opacity: 0.5 },
  picker: {
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
    backgroundColor: LIGHT_GRAY,
    borderRadius: 8,
    marginBottom: 10,
    color: LIGHT_PURPLE,
  },
  btn: {
    backgroundColor: LIGHT_PURPLE,
    padding: 14,
    alignItems: "center",
    borderRadius: 8,
    marginTop: 0,
  },
  btnText: {
    color: WHITE,
    fontWeight: "bold",
    fontSize: 16,
  },
  //  walker: {
  //   position: "absolute",
  //   top: -2, // Adjust as needed
  //   left: 10, // Adjust as needed
  //   zIndex: 1,
  // },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderRadius: 12,
    padding: 10,
    marginTop: 16,
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  stepWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  stepItem: { alignItems: "center" },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: LIGHT_PURPLE,
  },
  circleText: { color: WHITE, fontWeight: "bold", fontSize: 14 },
  stepLabel: { marginTop: 4, fontSize: 12, color: LIGHT_PURPLE },
  line: {
    height: 2,
    flex: 1,
    marginHorizontal: 5,
    marginTop: 6,
    backgroundColor: DOT_INACTIVE,
    position: "relative",
  },
  lineOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: LIGHT_PURPLE,
    transform: [{ scaleX: 0 }],
  },

  label: { fontWeight: "bold", marginBottom: 6 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginVertical: 10 },
  floorBtn: {
    backgroundColor: LIGHT_PURPLE,
    padding: 12,
    borderRadius: 25,
    alignItems: "center",
    marginBottom: 5,
  },
  floorBtnText: {
    color: WHITE,
    fontWeight: "bold",
  },
  roomBtn: {
    backgroundColor: WHITE,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    marginBottom: 5,
    borderWidth: 1.5,
    borderColor: LIGHT_PURPLE,
  },
  roomBtnText: {
    color: LIGHT_PURPLE,
    fontWeight: "bold",
  },
  sharingWrap: { marginTop: 5, flexDirection: "row", flexWrap: "wrap" },
  sharingBtn: {
    backgroundColor: WHITE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    margin: 3,
    borderWidth: 1.5,
    borderColor: LIGHT_PURPLE,
  },
  sharingBtnText: {
    color: LIGHT_PURPLE,
    fontWeight: "bold",
    fontSize: 12,
  },
  addFloorBtn: {
    marginTop: 20,
    backgroundColor: LIGHT_PURPLE,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  addFloorBtnText: {
    color: WHITE,
    fontWeight: "bold",
  },
  addRoomBtn: {
    backgroundColor: LIGHT_PURPLE,
    padding: 10,
    borderRadius: 20,
    marginTop: 5,
    alignItems: "center",
  },
  addRoomBtnText: {
    color: WHITE,
    fontWeight: "bold",
  },
  oval: {
    backgroundColor: WHITE,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 25,
    margin: 4,
    borderWidth: 1.5,
    borderColor: LIGHT_PURPLE,
  },
  ovalText: {
    color: LIGHT_PURPLE,
    fontWeight: "bold",
    fontSize: 11,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: WHITE,
    borderColor: DOT_INACTIVE,
    marginBottom: 10,
  },
  inputContainerStep2: {
    borderColor: DOT_INACTIVE, // Light gray border for step 2 inputs
  },
  inputIcon: {
    marginRight: 10, // Add some space between icon and text input
  },
  passwordToggle: {
    padding: 5,
  },
  addButton: {
    backgroundColor: LIGHT_PURPLE,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 12,
    marginLeft: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    color: WHITE,
    fontSize: 20,
    fontWeight: "bold",
  },
  facilityTag: {
    flexDirection: "row",
    backgroundColor: LIGHT_GRAY,
    borderRadius: 15,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginRight: 10,
    marginBottom: 10,
    alignItems: "center",
  },
  facilityText: {
    color: NAVY,
    marginRight: 5,
  },
  removeButton: {
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: {
    color: "#ff6b6b",
    fontSize: 14,
    fontWeight: "bold",
  },
  presetSelected: {
    backgroundColor: LIGHT_PURPLE,
    borderWidth: 2,
    borderColor: LIGHT_PURPLE,
  },
  mapActionBtn: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  mapActionText: {
    color: NAVY,
    fontSize: 13,
    fontWeight: "600",
  },
  suggestionItem: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  suggestionText: {
    color: GRAY,
    fontSize: 14,
  },
  map: {
    height: 200,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#000",
  },
  mapWrap: { position: "relative" },
  mapControls: { position: "absolute", right: 8, top: 8, alignItems: "center" },
  zoomBtn: {
    backgroundColor: WHITE,
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  zoomText: { color: NAVY, fontSize: 20, fontWeight: "700" },
  mapToggleWrap: { marginTop: 6, flexDirection: "row" },
  mapToggleBtn: {
    backgroundColor: WHITE,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: DOT_INACTIVE,
  },
  mapToggleActive: { backgroundColor: LIGHT_PURPLE, borderColor: LIGHT_PURPLE },
  mapToggleText: { color: GRAY, fontWeight: "700", fontSize: 12 },
  mapToggleTextActive: { color: LIGHT_PURPLE },
  loadingOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingCard: {
    backgroundColor: WHITE,
    padding: 30,
    borderRadius: 15,
    alignItems: "center",
    elevation: 5,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    fontWeight: "600",
    color: NAVY,
  },
});








