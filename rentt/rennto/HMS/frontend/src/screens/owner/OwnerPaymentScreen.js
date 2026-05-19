import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Alert, ActivityIndicator, Animated, StatusBar, Platform, Dimensions, TextInput, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import BASE_URL from '../../config/Api';
import { Svg, Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useLanguage } from '../../utils/LanguageContext';

const { width, height } = Dimensions.get('window');

const DEFAULT_TENANT_DATA = [
  { id: 1, name: 'Arjun Sharma', room: 'A-101', amount: 15000, dueDate: '05 May 2025', dueTime: '10:30 AM', status: 'paid', paidDate: '03 May 2025', paymentMethod: 'UPI' },
  { id: 2, name: 'Priya Mehta', room: 'A-102', amount: 10000, dueDate: '04 May 2025', dueTime: '09:15 AM', status: 'due', paidDate: null, paymentMethod: null },
  { id: 3, name: 'Rohan Verma', room: 'A-103', amount: 15000, dueDate: '03 May 2025', dueTime: '06:45 PM', status: 'paid', paidDate: '03 May 2025', paymentMethod: 'Cash' },
  { id: 4, name: 'Sneha Kapoor', room: 'A-104', amount: 10000, dueDate: '02 May 2025', dueTime: '11:20 AM', status: 'due', paidDate: null, paymentMethod: null },
  { id: 5, name: 'Vikram Singh', room: 'A-105', amount: 15000, dueDate: '01 May 2025', dueTime: '08:50 AM', status: 'paid', paidDate: '01 May 2025', paymentMethod: 'UPI' },
];

// Color Palette
const COLORS = {
  primaryBlue: '#8B5CF6',
  successGreen: '#22C55E',
  warningOrange: '#F59E0B',
  dangerRed: '#EF4444',
  background: '#F8FAFC',
  cardBg: '#FFFFFF',
  textPrimary: '#1E293B',
  textSecondary: '#64748B',
  textLight: '#94A3B8',
  glassBg: 'rgba(255, 255, 255, 0.8)',
  glassBorder: 'rgba(255, 255, 255, 0.3)',
};

const OwnerPaymentScreen = () => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [tenantData, setTenantData] = useState(DEFAULT_TENANT_DATA);
  const [stats, setStats] = useState({
    collected: 45000,
    pending: 25000,
    tenants: 5,
    collectedCount: 3,
    pendingCount: 2,
    cashCount: 1,
  });
  const [selectedMonth, setSelectedMonth] = useState('May 2025');
  const [filterTab, setFilterTab] = useState('all');
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [customMessage, setCustomMessage] = useState('');
  
  const [selectedProof, setSelectedProof] = useState(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showPartialPaymentModal, setShowPartialPaymentModal] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showCashPartialModal, setShowCashPartialModal] = useState(false);
  const [cashPartialData, setCashPartialData] = useState({
    paidAmount: 0,
    remainingBalance: 0,
    remainingDueDate: '',
    tenantNote: ''
  });
  const [partialPaymentData, setPartialPaymentData] = useState({
    paidAmount: 0,
    remainingBalance: 0,
    remainingDueDate: '',
    tenantNote: ''
  });
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  // Add these to your existing useState hooks
const [verificationQueue, setVerificationQueue] = useState([]);
const [selectedScreenshot, setSelectedScreenshot] = useState(null);


  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchPayments();
    
    // Background polling for payment updates
    const pollId = setInterval(() => {
      fetchPayments(true);
    }, 10000);

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    return () => clearInterval(pollId);
  }, []);

  const fetchPayments = async (isBackground = false) => {
    try {
      if (!isBackground) setLoading(true);
      const email = await AsyncStorage.getItem('ownerEmail');
      if (!email) {
        if (!isBackground) setLoading(false);
        return;
      }

      const response = await axios.get(`${BASE_URL}/api/owner-payments/${encodeURIComponent(email)}/`);
      const data = response.data;
      if (!Array.isArray(data)) {
        if (!isBackground) setLoading(false);
        return;
      }

      // Map API data to UI format
      const formattedData = data.map((item, index) => {
        const date = new Date(item.created_at);
        return {
          id: item.id || index,
          name: item.tenant_name || 'Unknown',
          room: item.property_name || 'N/A',
          amount: item.amount || 0,
          dueDate: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
          dueTime: date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          status: item.status === 'SUCCESS' ? 'paid' : 'due',
          paidDate: item.status === 'SUCCESS' ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null,
          paymentMethod: item.payment_screenshot ? 'UPI' : (item.status === 'SUCCESS' ? 'Cash' : null),
          payment_screenshot: item.payment_screenshot,
          txn_ref: item.txn_ref,
          tenant_email: item.tenant_email
        };
      });

      // Remove duplicates by txn_ref
      const uniqueData = [];
      const seenRefs = new Set();
      formattedData.forEach(item => {
        if (!seenRefs.has(item.txn_ref)) {
          seenRefs.add(item.txn_ref);
          uniqueData.push(item);
          if (!item.tenant_email) {
            console.log(`[DEBUG] Tenant ${item.name} is missing an email!`);
          }
        }
      });

      setTenantData(uniqueData);

      // Populate verification queue with payments that have screenshots but are still pending
      const queue = formattedData
        .filter(item => item.payment_screenshot && item.status === 'due')
        .map(item => ({
          id: item.id,
          tenantId: item.id,
          name: item.name,
          room: item.room,
          amount: item.amount,
          proofImage: item.payment_screenshot,
          timestamp: item.dueDate + ', ' + item.dueTime,
          txn_ref: item.txn_ref,
          tenant_email: item.tenant_email
        }));
      
      setVerificationQueue(queue);

      // Update stats
      const collected = formattedData.filter(t => t.status === 'paid').reduce((sum, t) => sum + t.amount, 0);
      const pending = formattedData.filter(t => t.status === 'due').reduce((sum, t) => sum + t.amount, 0);
      const collectedCount = formattedData.filter(t => t.status === 'paid').length;
      const pendingCount = formattedData.filter(t => t.status === 'due').length;
      const cashCount = formattedData.filter(t => t.paymentMethod === 'Cash').length;

      setStats({
        collected,
        pending,
        tenants: formattedData.length,
        collectedCount,
        pendingCount,
        cashCount,
      });

    } catch (error) {
      console.error("Error fetching payments:", error);
      Alert.alert('Error', 'Failed to fetch payment details.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case 'paid':
        return { bg: '#F0FDF4', color: '#22C55E', label: 'PAID', icon: 'checkmark-circle' };
      case 'due':
        return { bg: '#FFF7ED', color: '#F59E0B', label: 'DUE', icon: 'time' };
      case 'request_sent':
        return { bg: '#FEF3C7', color: '#F59E0B', label: 'REQUEST SENT', icon: 'time' };
      default:
        return { bg: '#F1F5F9', color: '#64748B', label: 'UNKNOWN', icon: 'help-circle' };
    }
  };

  const handleSendReminder = async (tenantName, tenantEmail) => {
    try {
      if (!tenantEmail) {
        Alert.alert('Error', `Missing email for ${tenantName}. Cannot send reminder.`);
        return;
      }
      setLoading(true);
      await axios.post(`${BASE_URL}/api/send-tenant-notification/`, {
        tenantEmail: tenantEmail,
        title: 'Rent Payment Reminder',
        message: `Hi ${tenantName}, this is a reminder for your rent payment. Please pay as soon as possible.`
      });
      setLoading(false);
      Alert.alert('Success', `Reminder sent to ${tenantName} successfully.`);
    } catch (error) {
      console.log('REMINDER ERROR:', error);
      setLoading(false);
      Alert.alert('Error', 'Failed to send reminder. Please try again.');
    }
  };

  const handleSendReminderToAll = async () => {
    try {
      console.log("Starting bulk reminders...");
      const pendingTenants = tenantData.filter(t => t.status === 'due');
      console.log("Pending tenants count:", pendingTenants.length);
      
      if (pendingTenants.length === 0) {
        Alert.alert('No Pending Payments', 'All tenants have already paid for this month.');
        return;
      }

      setLoading(true);
      let successCount = 0;
      
      for (const tenant of pendingTenants) {
        if (tenant.tenant_email) {
          try {
            await axios.post(`${BASE_URL}/api/send-tenant-notification/`, {
              tenantEmail: tenant.tenant_email,
              title: 'Urgent Rent Payment Reminder',
              message: `Hi ${tenant.name}, this is a reminder for your rent payment for ${selectedMonth}. Please pay at your earliest convenience.`
            });
            successCount++;
          } catch (err) {
            console.log(`Failed to send to ${tenant.name}:`, err.message);
          }
        }
      }
      
      setLoading(false);
      Alert.alert('Success', `Reminders sent to ${successCount} tenants successfully.`);
      setShowPendingModal(false);
    } catch (error) {
      console.log('BULK REMINDER ERROR:', error);
      setLoading(false);
      Alert.alert('Error', 'Failed to process bulk reminders: ' + error.message);
    }
  };

  const handleSendRequest = (tenantName) => {
    Alert.alert('Request Sent', `Payment request sent to ${tenantName}.`);
  };

  const handleMonthChange = (direction) => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                    'July', 'August', 'September', 'October', 'November', 'December'];
    const currentMonthIndex = months.findIndex(m => selectedMonth.startsWith(m));
    let newMonthIndex = currentMonthIndex + direction;
    
    if (newMonthIndex < 0) newMonthIndex = 11;
    if (newMonthIndex > 11) newMonthIndex = 0;
    
    const currentYear = parseInt(selectedMonth.split(' ')[1]);
    let newYear = currentYear;
    
    if (newMonthIndex === 0 && currentMonthIndex === 11) newYear = currentYear + 1;
    if (newMonthIndex === 11 && currentMonthIndex === 0) newYear = currentYear - 1;
    
    setSelectedMonth(`${months[newMonthIndex]} ${newYear}`);
  };

  const handleDownloadReport = () => {
    Alert.alert('Download Report', 'Payment report will be downloaded as PDF.');
    setShowDownloadModal(true);
  };

  const handleManualStatusChange = async (tenantId, newStatus, txn_ref) => {
    try {
      setLoading(true);
      await axios.post(`${BASE_URL}/api/update-payment/`, {
        txn_ref: txn_ref,
        status: newStatus === 'paid' ? 'SUCCESS' : 'FAILED'
      });
      
      Alert.alert('Status Updated', `Tenant payment status has been updated to ${newStatus}.`);
      fetchPayments(); // Refresh data
      setShowFilterModal(false);
    } catch (error) {
      console.error("Error updating status:", error);
      Alert.alert('Error', 'Failed to update payment status.');
    } finally {
      setLoading(false);
    }
  };

  const handleFullCashPaid = (tenant) => {
    Alert.alert(
      'Full Cash Payment',
      `Confirm full cash payment of ₹${tenant.amount.toLocaleString()} from ${tenant.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Yes, Full Paid', 
          onPress: async () => {
            try {
              setLoading(true);
              await axios.post(`${BASE_URL}/api/update-payment/`, {
                txn_ref: tenant.txn_ref,
                status: 'SUCCESS'
              });
              
              Alert.alert('Success', 'Full cash payment recorded.');
              fetchPayments(); // Refresh data
            } catch (error) {
              console.error("Error marking cash payment:", error);
              Alert.alert('Error', 'Failed to update payment status.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

    const handleMarkAsCashPaid = (tenant) => {
      setSelectedTenant(tenant);
      setCashPartialData({
        paidAmount: tenant.amount * 0.5,
        remainingBalance: tenant.amount * 0.5,
        remainingDueDate: '20 May 2025',
        tenantNote: 'Will pay remaining amount on 20th'
      });
      setShowCashPartialModal(true);
    };

  const handleSendMessage = () => {
    if (customMessage.trim()) {
      Alert.alert('Message Sent', `Message sent to ${selectedTenant.name}.`);
      setShowMessageModal(false);
      setCustomMessage('');
      setSelectedTenant(null);
    } else {
      Alert.alert('Error', 'Please enter a message.');
    }
  };

  const handleVerifyPayment = async (proofId, tenantId, txn_ref, tenantEmail, tenantName) => {
    try {
      console.log("Verifying payment:", txn_ref);
      setLoading(true);
      const response = await axios.post(`${BASE_URL}/api/update-payment/`, {
        txn_ref: txn_ref,
        status: 'SUCCESS'
      });
      
      console.log("Verify Response:", response.data);

      // 🔔 Send Notification to Tenant
      if (tenantEmail) {
        await axios.post(`${BASE_URL}/api/send-tenant-notification/`, {
          tenantEmail: tenantEmail,
          title: 'Payment Verified!',
          message: `Hi ${tenantName || 'Tenant'}, your rent payment of ₹${response.data?.amount || ''} has been successfully verified by the owner.`
        });
      }

      Alert.alert('Success', 'Payment verified and notification sent to tenant.');
      await fetchPayments(); // Refresh data
      setShowVerifyModal(false);
    } catch (error) {
      console.error("Error verifying payment:", error.response?.data || error.message);
      Alert.alert('Error', `Failed to verify payment: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRejectPayment = async (proofId, txn_ref, tenantEmail, tenantName) => {
    try {
      console.log("Rejecting payment:", txn_ref);
      setLoading(true);
      const response = await axios.post(`${BASE_URL}/api/update-payment/`, {
        txn_ref: txn_ref,
        status: 'FAILED'
      });
      
      console.log("Reject Response:", response.data);

      // 🔔 Send Notification to Tenant
      if (tenantEmail) {
        await axios.post(`${BASE_URL}/api/send-tenant-notification/`, {
          tenantEmail: tenantEmail,
          title: 'Payment Rejected',
          message: `Hi ${tenantName || 'Tenant'}, your payment proof was rejected by the owner. Please check your transaction details and re-upload the screenshot.`
        });
      }

      Alert.alert('Rejected', 'Payment proof rejected and tenant notified.');
      await fetchPayments(); // Refresh data
      setShowVerifyModal(false);
    } catch (error) {
      console.error("Error rejecting payment:", error.response?.data || error.message);
      Alert.alert('Error', `Failed to reject payment: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSetReminder = async (proof) => {
    try {
      console.log("Setting partial reminder for:", proof.name);
      
      if (proof.tenant_email) {
        setLoading(true);
        await axios.post(`${BASE_URL}/api/send-tenant-notification/`, {
          tenantEmail: proof.tenant_email,
          title: 'Partial Payment Update',
          message: `Hi ${proof.name}, we have received your partial payment. Please pay the remaining balance of ₹${partialPaymentData.remainingBalance} by ${partialPaymentData.remainingDueDate}.`
        });
        setLoading(false);
        Alert.alert('Success', 'Partial payment confirmed and tenant notified.');
      }
      
      // Close the partial payment modal
      setShowPartialPaymentModal(false);
      setShowVerifyModal(false); // Close the whole flow
      await fetchPayments();
    } catch (error) {
      console.log("PARTIAL REMINDER ERROR:", error);
      setLoading(false);
      Alert.alert('Error', 'Failed to send partial payment notification.');
    }
  };

  const handleConfirmCashPartial = () => {
    // Update tenant status to partial paid
    setTenantData(tenantData.map(t => 
      t.id === selectedTenant.id ? { ...t, status: 'partial', paymentMethod: 'Cash', paidDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) } : t
    ));
    // Set the tenant for messaging
    setCustomMessage(`Hi ${selectedTenant.name}, you have paid ₹${cashPartialData.paidAmount.toLocaleString()} in cash out of ₹${selectedTenant.amount.toLocaleString()}. Remaining balance of ₹${cashPartialData.remainingBalance.toLocaleString()} is due by ${cashPartialData.remainingDueDate}. Please complete the payment on time.`);
    // Open the message modal
    setShowMessageModal(true);
    // Close the cash partial modal
    setShowCashPartialModal(false);
    Alert.alert('Success', 'Partial cash payment recorded.');
  };

  const filteredTenants = tenantData.filter(tenant => {
    if (filterTab === 'all') return true;
    if (filterTab === 'due') return tenant.status === 'due';
    if (filterTab === 'paid') return tenant.status === 'paid';
    if (filterTab === 'request_sent') return tenant.status === 'request_sent';
    return true;
  });

  const dueTenants = tenantData.filter(t => t.status === 'due');

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryBlue} />
        <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>{t("loading") || "Loading..."}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <View style={styles.headerLeft}>
                <Text style={styles.headerTitle}>{t("owner_dashboard") || "Owner Dashboard"}</Text>
                <Text style={styles.headerSubtitle}>{t("manage_payments") || "Manage your property payments"}</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <View style={styles.monthSelector}>
                <TouchableOpacity onPress={() => handleMonthChange(-1)} style={styles.monthArrow}>
                  <Ionicons name="chevron-back" size={20} color={COLORS.primaryBlue} />
                </TouchableOpacity>
                <Text style={styles.monthText}>{selectedMonth}</Text>
                <TouchableOpacity onPress={() => handleMonthChange(1)} style={styles.monthArrow}>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.primaryBlue} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.downloadBtn} onPress={handleDownloadReport}>
                <Ionicons name="download-outline" size={16} color={COLORS.primaryBlue} />
                <Text style={styles.downloadBtnText}>{t("download_report") || "Download Report"}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Verification Alert */}
          {verificationQueue.length > 0 && (
            <TouchableOpacity 
              style={styles.verificationAlert} 
              onPress={() => {
                setSelectedProof(verificationQueue[0]);
                setShowVerifyModal(true);
              }}
            >
              <LinearGradient
                 colors={['#8B5CF6', '#6D28D9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.verificationGradient}
              >
                <View style={styles.alertContent}>
                  <MaterialCommunityIcons name="shield-check-outline" size={20} color="#FFF" />
                  <Text style={styles.alertText}>
                    {verificationQueue.length} {t("payment") || "Payment"} {verificationQueue.length > 1 ? t("proofs") || 'proofs' : t("proof") || 'proof'} {t("waiting_approval") || "waiting for approval"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Summary Cards */}
          <View style={styles.summaryCards}>
            <View style={[styles.summaryCard, styles.summaryCardGreen]}>
              <View style={styles.summaryIcon}>
                <Ionicons name="wallet" size={24} color={COLORS.successGreen} />
              </View>
              <View style={styles.summaryContent}>
                <Text style={styles.summaryLabel}>{t("total_collected") || "Total Collected"}</Text>
                <Text style={styles.summaryValue}>₹{stats.collected.toLocaleString()}</Text>
                <Text style={styles.summarySubtext}>{stats.collectedCount} {t("payments") || "Payments"}</Text>
              </View>
            </View>

            <View style={[styles.summaryCard, styles.summaryCardOrange]}>
              <View style={styles.summaryIcon}>
                <Ionicons name="time" size={24} color={COLORS.warningOrange} />
              </View>
              <View style={styles.summaryContent}>
                <Text style={styles.summaryLabel}>{t("total_pending") || "Total Pending"}</Text>
                <Text style={styles.summaryValue}>₹{stats.pending.toLocaleString()}</Text>
                <Text style={styles.summarySubtext}>{stats.pendingCount} {t("payments") || "Payments"}</Text>
              </View>

            </View>

            <View style={[styles.summaryCard, styles.summaryCardBlue]}>
              <View style={styles.summaryIcon}>
                <Ionicons name="people" size={24} color={COLORS.primaryBlue} />
              </View>
              <View style={styles.summaryContent}>
                <Text style={styles.summaryLabel}>{t("total_tenants") || "Total Tenants"}</Text>
                <Text style={styles.summaryValue}>{stats.tenants}</Text>
                <Text style={styles.summarySubtext}>{t("this_month") || "This Month"}</Text>
              </View>
            </View>
          </View>

          {/* Tab Navigation */}
          <View style={styles.tabContainer}>
            <TouchableOpacity 
              style={[styles.tab, filterTab === 'all' && styles.tabActive]}
              onPress={() => setFilterTab('all')}
            >
              <Text style={[styles.tabText, filterTab === 'all' && styles.tabTextActive]}>
                {t("all") || "All"} ({stats.tenants})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, filterTab === 'paid' && styles.tabActive]}
              onPress={() => setFilterTab('paid')}
            >
              <Text style={[styles.tabText, filterTab === 'paid' && styles.tabTextActive]}>
                {t("paid") || "Paid"} ({stats.collectedCount})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, filterTab === 'due' && styles.tabActive]}
              onPress={() => setFilterTab('due')}
            >
              <Text style={[styles.tabText, filterTab === 'due' && styles.tabTextActive]}>
                {t("due") || "Due"} ({stats.pendingCount})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, filterTab === 'cash' && styles.tabActive]}
              onPress={() => setFilterTab('cash')}
            >
              <Text style={[styles.tabText, filterTab === 'cash' && styles.tabTextActive]}>
                {t("cash") || "Cash"} ({stats.cashCount})
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tenant List Header */}
          {filterTab !== 'cash' && (
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>{t("tenant_payment_status") || "Tenant Payment Status"}</Text>
              <View style={styles.listActions}>
                <Text style={styles.sortText}>{t("newest_first") || "Newest First"}</Text>
                <Ionicons name="chevron-down" size={14} color={COLORS.textSecondary} />
                <TouchableOpacity style={styles.filterBtn} onPress={() => setShowFilterModal(true)}>
                  <Ionicons name="options-outline" size={18} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Cash Payment Screen */}
          {filterTab === 'cash' ? (
            <View style={styles.cashPaymentScreen}>
              <View style={styles.cashHeader}>
                <LinearGradient
                  colors={['#8B5CF6', '#6D28D9']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cashHeaderBg}
                >
                  <MaterialCommunityIcons name="cash" size={32} color="#FFF" />
                </LinearGradient>
                <View style={styles.cashHeaderText}>
                  <Text style={styles.cashTitle}>{t("cash_payments") || "Cash Payments"}</Text>
                  <Text style={styles.cashSubtitle}>{t("track_manage_cash") || "Track and manage cash payments"}</Text>
                </View>
              </View>

              <View style={styles.cashTenantList}>
                {tenantData.filter(t => t.status !== 'paid').map((tenant, index) => (
                  <View key={`${tenant.id}-${tenant.txn_ref || index}`} style={styles.cashTenantCard}>
                    <View style={styles.cashTenantLeft}>
                      <View style={styles.tenantAvatar}>
                        <Text style={styles.tenantInitial}>{tenant.name.charAt(0)}</Text>
                      </View>
                      <View style={styles.cashTenantDetails}>
                        <Text style={styles.tenantName}>{tenant.name}</Text>
                        <Text style={styles.tenantRoom}>{tenant.room}</Text>
                        <Text style={styles.cashAmount}>₹{tenant.amount.toLocaleString()}</Text>
                      </View>
                    </View>
                    <View style={styles.cashTenantRight}>
                      {tenant.paymentMethod === 'Cash' && tenant.status === 'paid' ? (
                        <View style={styles.cashPaidBadge}>
                          <MaterialCommunityIcons name="cash" size={16} color={COLORS.successGreen} />
                          <Text style={styles.cashPaidText}>{t("paid_by_cash") || "Paid by Cash"}</Text>
                        </View>
                      ) : (
                        <View style={styles.cashActionColumn}>
                          <TouchableOpacity 
                            style={styles.markCashBtn}
                            onPress={() => handleMarkAsCashPaid(tenant)}
                          >
                            <Text style={styles.markCashBtnText}>{t("mark_cash_paid") || "Mark as Cash Paid"}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity 
                            style={styles.fullPaidBtnSmall}
                            onPress={() => handleFullCashPaid(tenant)}
                          >
                            <Text style={styles.fullPaidBtnTextSmall}>{t("full_paid") || "Full Paid"}</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            /* Regular Tenant List */
            <View style={styles.tenantList}>
              {filteredTenants.map((tenant, index) => {
                if (!tenant) return null;
                const statusStyle = getStatusStyle(tenant.status);
                return (
                  <View key={`${tenant.id}-${tenant.txn_ref || index}`} style={styles.tenantCard}>
                    <View style={styles.tenantLeft}>
                      <View style={styles.tenantAvatar}>
                        <Text style={styles.tenantInitial}>{(tenant.name || 'U').charAt(0)}</Text>
                      </View>
                      <View style={styles.tenantDetails}>
                        <Text style={styles.tenantName}>{tenant.name}</Text>
                        <Text style={styles.tenantRoom}>{tenant.room}</Text>
                        <Text style={styles.tenantRent}>{t("rent_for") || "Rent for"} {new Date().toLocaleString('default', { month: 'long' })} {new Date().getFullYear()}</Text>
                        <View style={styles.tenantDueInfo}>
                          <Ionicons name="calendar-outline" size={12} color={COLORS.textLight} />
                          <Text style={styles.tenantDueText}>{t("due") || "Due"} {tenant.dueDate}, {tenant.dueTime}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.tenantRight}>
                      <Text style={styles.tenantAmount}>₹{(tenant.amount || 0).toLocaleString()}</Text>
                      {tenant.paymentMethod && (
                        <View style={[styles.paymentMethodBadge, tenant.paymentMethod === 'UPI' ? styles.paymentMethodUPI : styles.paymentMethodCash]}>
                          {tenant.paymentMethod === 'UPI' ? (
                            <Ionicons name="card" size={12} color={COLORS.successGreen} />
                          ) : (
                            <MaterialCommunityIcons name="cash" size={12} color={COLORS.warningOrange} />
                          )}
                          <Text style={[styles.paymentMethodBadgeText, tenant.paymentMethod === 'UPI' ? styles.paymentMethodTextUPI : styles.paymentMethodTextCash]}>
                            {t(tenant.paymentMethod?.toLowerCase()) || tenant.paymentMethod}
                          </Text>
                        </View>
                      )}
                      <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                        <Ionicons name={statusStyle.icon} size={14} color={statusStyle.color} />
                        <Text style={[styles.statusText, { color: statusStyle.color }]}>{t(statusStyle.label?.toLowerCase()) || statusStyle.label}</Text>
                      </View>
                      {tenant.status === 'due' && (
                        <View style={styles.tenantActionButtons}>
                          <TouchableOpacity 
                            style={styles.paidBtnSmall}
                            onPress={() => handleManualStatusChange(tenant.id, 'paid', tenant.txn_ref)}
                          >
                            <Text style={styles.paidBtnTextSmall}>{t("mark_paid") || "Mark Paid"}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity 
                            style={styles.requestBtn}
                            onPress={() => {
                              setSelectedTenant(tenant);
                              setShowMessageModal(true);
                            }}
                          >
                            <Text style={styles.requestBtnText}>{t("message") || "Message"}</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Reminder Section */}
          <View style={styles.reminderSection}>
            <View style={styles.reminderContent}>
              <LinearGradient
                colors={['#8B5CF6', '#6D28D9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.reminderIconBg}
              >
                <Ionicons name="notifications" size={32} color="#FFF" />
              </LinearGradient>
              <View style={styles.reminderText}>
                <Text style={styles.reminderTitle}>{t("stay_on_top_payments") || "Stay on top of your payments"}</Text>
                <Text style={styles.reminderSubtitle}>{t("send_reminders_pending") || "Send reminders to tenants with pending payments."}</Text>
              </View>
            </View>
            <TouchableOpacity 
              style={styles.reminderBtn}
              onPress={() => setShowPendingModal(true)}
            >
              <Text style={styles.reminderBtnText}>{t("send_reminder_all") || "Send Reminder to All"}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 100 }} />
        </Animated.View>
      </ScrollView>

      {/* Pending Payments Modal */}
      <Modal visible={showPendingModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowPendingModal(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{t("send_reminders") || "Send Reminders"}</Text>
                <Text style={styles.modalSubtitle}>{dueTenants.length} {t("tenants_with_due") || "tenants with due payments"}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPendingModal(false)}>
                <Ionicons name="close-circle" size={32} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.pendingList} showsVerticalScrollIndicator={false}>
              {dueTenants.map((tenant) => {
                const statusStyle = getStatusStyle(tenant.status);
                return (
                  <View key={tenant.id} style={styles.pendingItem}>
                    <View style={styles.pendingLeft}>
                      <View style={[styles.tenantAvatar, { backgroundColor: '#FEE2E2' }]}>
                        <Text style={[styles.tenantInitial, { color: COLORS.dangerRed }]}>{tenant.name.charAt(0)}</Text>
                      </View>
                      <View style={styles.pendingInfo}>
                        <Text style={styles.pendingName}>{tenant.name}</Text>
                        <Text style={styles.pendingRoom}>{tenant.room}</Text>
                        <View style={styles.pendingMeta}>
                          <Ionicons name="calendar" size={12} color={COLORS.textLight} />
                          <Text style={styles.pendingDue}>{t("due") || "Due"}: {tenant.dueDate}, {tenant.dueTime}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.pendingRight}>
                      <Text style={styles.pendingAmount}>₹{tenant.amount.toLocaleString()}</Text>
                      <TouchableOpacity 
                        style={styles.sendRemindBtn}
                        onPress={() => handleSendReminder(tenant.name, tenant.tenant_email)}
                      >
                        <Ionicons name="send-outline" size={14} color={COLORS.primaryBlue} />
                        <Text style={styles.sendRemindText}>{t("send") || "Send"}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity 
              style={styles.sendAllRemindBtn}
              onPress={handleSendReminderToAll}
            >
              <Text style={styles.sendAllRemindText}>{t("send_reminder_all") || "Send Reminder to All"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>


      {/* Download Report Modal */}
      <Modal visible={showDownloadModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowDownloadModal(false)}
          />
          <View style={styles.centerModalContent}>
            <View style={styles.centerModalBody}>
              <LinearGradient
                 colors={['#8B5CF6', '#6D28D9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.downloadIconBg}
              >
                <Ionicons name="document-text" size={48} color="#FFF" />
              </LinearGradient>
              <Text style={styles.centerModalTitle}>{t("download_report") || "Download Report"}</Text>
              <Text style={styles.centerModalSubtitle}>{t("report_ready") || "Payment report for {month} is ready to download.".replace("{month}", selectedMonth)}</Text>
              
              <TouchableOpacity 
                style={styles.downloadActionBtn}
                onPress={() => {
                  Alert.alert(t("success") || 'Success', t("report_downloaded") || 'Report downloaded successfully!');
                  setShowDownloadModal(false);
                }}
              >
                <Ionicons name="download" size={20} color="#FFF" />
                <Text style={styles.downloadActionText}>{t("download_pdf") || "Download PDF"}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.cancelBtn}
                onPress={() => setShowDownloadModal(false)}
              >
                <Text style={styles.cancelText}>{t("cancel") || "Cancel"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Message Modal */}
      <Modal visible={showMessageModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowMessageModal(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{t("send_message") || "Send Message"}</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedTenant?.name} - {selectedTenant?.room}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowMessageModal(false)}>
                <Ionicons name="close-circle" size={32} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.messageModalBody}>
              <View style={styles.quickMessageContainer}>
                <Text style={styles.quickMessageTitle}>{t("quick_messages") || "Quick Messages"}</Text>
                <TouchableOpacity 
                  style={styles.quickMessageBtn}
                  onPress={() => setCustomMessage(t("payment_reminder_msg") || 'Please pay your rent by the due date.')}
                >
                  <Text style={styles.quickMessageText}>{t("payment_reminder") || "Payment Reminder"}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.quickMessageBtn}
                  onPress={() => setCustomMessage(t("overdue_notice_msg") || 'Your rent is overdue. Please pay immediately.')}
                >
                  <Text style={styles.quickMessageText}>{t("overdue_notice") || "Overdue Notice"}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.quickMessageBtn}
                  onPress={() => setCustomMessage(t("payment_received_msg") || 'Thank you for your payment!')}
                >
                  <Text style={styles.quickMessageText}>{t("payment_received") || "Payment Received"}</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.customMessageTitle}>{t("custom_message") || "Custom Message"}</Text>
              <TextInput
                style={styles.customMessageInput}
                placeholder={t("type_message_here") || "Type your message here..."}
                placeholderTextColor={COLORS.textLight}
                value={customMessage}
                onChangeText={setCustomMessage}
                multiline
                numberOfLines={4}
              />

              <TouchableOpacity 
                style={styles.sendMessageBtn}
                onPress={handleSendMessage}
              >
                <Ionicons name="send" size={20} color="#FFF" />
                <Text style={styles.sendMessageText}>{t("send_message") || "Send Message"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>




      {/* --- PREMIUM VERIFICATION MODAL --- */}
      <Modal visible={showVerifyModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.verificationModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t("verify_payment") || "Verify Payment"}</Text>
              <TouchableOpacity onPress={() => setShowVerifyModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
            
              

              {/* Verification Requests for Selected Date */}
              <View style={styles.requestsList}>
                {verificationQueue.length > 0 ? (
                  verificationQueue.map((proof) => (
                    <View key={proof.id} style={styles.proofCard}>
                      <View style={styles.proofHeader}>
                        <View style={styles.proofTenantInfo}>
                          <View style={styles.proofAvatar}>
                            <Text style={styles.proofAvatarText}>{proof.name.charAt(0)}</Text>
                          </View>
                          <View>
                            <Text style={styles.proofName}>{proof.name}</Text>
                            <Text style={styles.proofRoom}>{proof.room}</Text>
                          </View>
                        </View>
                        <Text style={styles.proofAmount}>₹{proof.amount.toLocaleString()}</Text>
                      </View>

                      <Text style={[styles.proofLabel, { marginTop: 12 }]}>{t("payment_screenshot") || "Payment Screenshot"}</Text>
                      <TouchableOpacity 
                        style={styles.screenshotPlaceholder}
                        onPress={() => setSelectedScreenshot(proof.proofImage)}
                      >
                        {proof.proofImage ? (
                          <Image source={{ uri: proof.proofImage }} style={styles.screenshotImage} />
                        ) : (
                          <>
                            <MaterialCommunityIcons name="file-image-outline" size={48} color={COLORS.textLight} />
                            <Text style={{color: COLORS.textLight, marginTop: 8}}>{t("screenshot_preview") || "Screenshot Preview"}</Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <View style={styles.proofFooter}>
                        <Text style={styles.proofTimestamp}>{proof.timestamp}</Text>
                        <View style={styles.proofActions}>
                          <TouchableOpacity 
                            style={styles.partialBtn}
                            onPress={() => {
                              setSelectedProof(proof);
                              setPartialPaymentData({
                                paidAmount: proof.amount * 0.5,
                                remainingBalance: proof.amount * 0.5,
                                remainingDueDate: '20 May 2025',
                                tenantNote: 'Will pay remaining amount on 20th'
                              });
                              setShowPartialPaymentModal(true);
                            }}
                          >
                            <Ionicons name="percent" size={18} color="#FFF" />
                            <Text style={styles.partialBtnText}>{t("remaining") || "Remaining"}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity 
                             style={styles.rejectSmallBtn}
                             onPress={() => handleRejectPayment(proof.id, proof.txn_ref, proof.tenant_email, proof.name)}
                           >
                             <Ionicons name="close" size={10} color="#FFF" />
                             <Text style={styles.rejectSmallText}>{t("reject") || "Reject"}</Text>
                           </TouchableOpacity>
                           <TouchableOpacity 
                             style={styles.verifySmallBtn}
                             onPress={() => handleVerifyPayment(proof.id, proof.tenantId, proof.txn_ref, proof.tenant_email, proof.name)}
                           >
                            <Ionicons name="checkmark" size={18} color="#FFF" />
                            <Text style={styles.verifySmallText}>{t("verify") || "Verify"}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))
                ) : (
                  <View style={styles.noProofsContainer}>
                    <MaterialCommunityIcons name="check-circle-outline" size={64} color={COLORS.successGreen} />
                    <Text style={styles.noProofsText}>{t("no_payment_proofs") || "No Payment Proofs"}</Text>
                    <Text style={styles.noProofsSubtext}>{t("all_payments_verified") || "All payments verified for this date"}</Text>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Full Image Modal INSIDE VerifyModal for better visibility */}
            <Modal visible={!!selectedScreenshot} transparent={true} animationType="fade">
              <View style={styles.fullImageModalContainer}>
                <TouchableOpacity 
                  style={styles.fullImageCloseBtn} 
                  onPress={() => setSelectedScreenshot(null)}
                >
                  <Ionicons name="close-circle" size={40} color="#FFF" />
                </TouchableOpacity>
                {selectedScreenshot && (
                  <Image 
                    source={{ uri: selectedScreenshot }} 
                    style={styles.fullImagePreview} 
                    resizeMode="contain" 
                  />
                )}
              </View>
            </Modal>
          </View>
        </View>
      </Modal>

      {/* --- PARTIAL PAYMENT APPROVAL MODAL --- */}
      <Modal visible={showPartialPaymentModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.partialModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Partial Payment Approval</Text>
              <View style={styles.headerActions}>
                <TouchableOpacity onPress={() => setIsEditMode(!isEditMode)} style={styles.editBtn}>
                  <Ionicons name={isEditMode ? "checkmark" : "create-outline"} size={20} color={COLORS.primaryBlue} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowPartialPaymentModal(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.tenantSummary}>
                <View style={styles.tenantAvatar}>
                  <Text style={styles.tenantAvatarText}>{selectedProof?.name?.charAt(0) || 'T'}</Text>
                </View>
                <View style={styles.tenantInfo}>
                  <Text style={styles.tenantName}>{selectedProof?.name}</Text>
                  <Text style={styles.tenantRoom}>{selectedProof?.room}</Text>
                </View>
                <Text style={styles.totalAmount}>₹{selectedProof?.amount?.toLocaleString()}</Text>
              </View>

              <View style={styles.partialPaymentSection}>
                <View style={styles.partialHeader}>
                  <Ionicons name="cash-outline" size={20} color={COLORS.primaryBlue} />
                  <Text style={styles.partialTitle}>Payment Breakdown</Text>
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Paid Amount</Text>
                  {isEditMode ? (
                    <TextInput
                      style={styles.editInput}
                      value={partialPaymentData.paidAmount.toString()}
                      onChangeText={(text) => {
                        const paid = parseFloat(text) || 0;
                        setPartialPaymentData({
                          ...partialPaymentData,
                          paidAmount: paid,
                          remainingBalance: selectedProof?.amount - paid
                        });
                      }}
                      keyboardType="numeric"
                    />
                  ) : (
                    <Text style={styles.partialValue}>₹{partialPaymentData.paidAmount.toLocaleString()}</Text>
                  )}
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Remaining Balance</Text>
                  <Text style={[styles.partialValue, styles.remainingValue]}>₹{partialPaymentData.remainingBalance.toLocaleString()}</Text>
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Remaining Due Date</Text>
                  {isEditMode ? (
                    <TextInput
                      style={styles.editInput}
                      value={partialPaymentData.remainingDueDate}
                      onChangeText={(text) => setPartialPaymentData({...partialPaymentData, remainingDueDate: text})}
                      placeholder="DD MMM YYYY"
                    />
                  ) : (
                    <Text style={styles.partialDate}>{partialPaymentData.remainingDueDate}</Text>
                  )}
                </View>
              </View>

              <View style={styles.noteSection}>
                <Text style={styles.noteLabel}>Tenant Note</Text>
                {isEditMode ? (
                  <TextInput
                    style={styles.editNoteInput}
                    value={partialPaymentData.tenantNote}
                    onChangeText={(text) => setPartialPaymentData({...partialPaymentData, tenantNote: text})}
                    placeholder="Enter tenant note..."
                    multiline
                  />
                ) : (
                  <Text style={styles.noteText}>{partialPaymentData.tenantNote}</Text>
                )}
              </View>
              
              <TouchableOpacity 
                style={styles.setReminderBtn}
                onPress={() => handleSetReminder(selectedProof)}
              >
                <Ionicons name="alarm-outline" size={18} color="#FFF" />
                <Text style={styles.setReminderText}>Set Reminder</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* --- CASH PARTIAL PAYMENT MODAL --- */}
      <Modal visible={showCashPartialModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.partialModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cash Partial Payment</Text>
              <View style={styles.headerActions}>
                <TouchableOpacity onPress={() => setIsEditMode(!isEditMode)} style={styles.editBtn}>
                  <Ionicons name={isEditMode ? "checkmark" : "create-outline"} size={20} color={COLORS.primaryBlue} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowCashPartialModal(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.tenantSummary}>
                <View style={styles.tenantAvatar}>
                  <Text style={styles.tenantAvatarText}>{selectedTenant?.name?.charAt(0) || 'T'}</Text>
                </View>
                <View style={styles.tenantInfo}>
                  <Text style={styles.tenantName}>{selectedTenant?.name}</Text>
                  <Text style={styles.tenantRoom}>{selectedTenant?.room}</Text>
                </View>
                <Text style={styles.totalAmount}>₹{selectedTenant?.amount?.toLocaleString()}</Text>
              </View>

              <View style={styles.partialPaymentSection}>
                <View style={styles.partialHeader}>
                  <Ionicons name="cash-outline" size={20} color={COLORS.primaryBlue} />
                  <Text style={styles.partialTitle}>Cash Payment Breakdown</Text>
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Paid Amount (Cash)</Text>
                  {isEditMode ? (
                    <TextInput
                      style={styles.editInput}
                      value={cashPartialData.paidAmount.toString()}
                      onChangeText={(text) => {
                        const paid = parseFloat(text) || 0;
                        setCashPartialData({
                          ...cashPartialData,
                          paidAmount: paid,
                          remainingBalance: selectedTenant?.amount - paid
                        });
                      }}
                      keyboardType="numeric"
                    />
                  ) : (
                    <Text style={styles.partialValue}>₹{cashPartialData.paidAmount.toLocaleString()}</Text>
                  )}
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Remaining Balance</Text>
                  <Text style={[styles.partialValue, styles.remainingValue]}>₹{cashPartialData.remainingBalance.toLocaleString()}</Text>
                </View>
                
                <View style={styles.partialRow}>
                  <Text style={styles.partialLabel}>Remaining Due Date</Text>
                  {isEditMode ? (
                    <TextInput
                      style={styles.editInput}
                      value={cashPartialData.remainingDueDate}
                      onChangeText={(text) => setCashPartialData({...cashPartialData, remainingDueDate: text})}
                      placeholder="DD MMM YYYY"
                    />
                  ) : (
                    <Text style={styles.partialDate}>{cashPartialData.remainingDueDate}</Text>
                  )}
                </View>
              </View>

              <View style={styles.noteSection}>
                <Text style={styles.noteLabel}>Tenant Note</Text>
                {isEditMode ? (
                  <TextInput
                    style={styles.editNoteInput}
                    value={cashPartialData.tenantNote}
                    onChangeText={(text) => setCashPartialData({...cashPartialData, tenantNote: text})}
                    placeholder="Enter tenant note..."
                    multiline
                  />
                ) : (
                  <Text style={styles.noteText}>{cashPartialData.tenantNote}</Text>
                )}
              </View>
              
              <TouchableOpacity 
                style={styles.setReminderBtn}
                onPress={handleConfirmCashPartial}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFF" />
                <Text style={styles.setReminderText}>Confirm & Send Reminder</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Full Image Modal for Verification */}
      <Modal visible={!!selectedScreenshot} transparent={true} animationType="fade">
        <View style={styles.fullImageModalContainer}>
          <TouchableOpacity 
            style={styles.fullImageCloseBtn} 
            onPress={() => setSelectedScreenshot(null)}
          >
            <Ionicons name="close-circle" size={40} color="#FFF" />
          </TouchableOpacity>
          {selectedScreenshot && (
            <Image 
              source={{ uri: selectedScreenshot }} 
              style={styles.fullImagePreview} 
              resizeMode="contain" 
            />
          )}
        </View>
      </Modal>

      {/* Bottom Navigation */}
      {/* <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="home-outline" size={24} color={COLORS.textLight} />
          <Text style={styles.navText}>Overview</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.navItem, styles.navItemActive]}>
          <Ionicons name="wallet" size={24} color={COLORS.primaryBlue} />
          <Text style={[styles.navText, styles.navTextActive]}>Payments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="people-outline" size={24} color={COLORS.textLight} />
          <Text style={styles.navText}>Tenants</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="bar-chart-outline" size={24} color={COLORS.textLight} />
          <Text style={styles.navText}>Reports</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="settings-outline" size={24} color={COLORS.textLight} />
          <Text style={styles.navText}>Settings</Text>
        </TouchableOpacity>
      </View> */}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  
  // Header
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    backgroundColor: '#FFF',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.dangerRed,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFF',
  },
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  monthArrow: {
    padding: 6,
  },
  monthText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginHorizontal: 12,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  downloadBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryBlue,
    marginLeft: 6,
  },
  
  // Summary Cards
  summaryCards: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryCardGreen: {
    borderTopWidth: 3,
    borderTopColor: COLORS.successGreen,
  },
  summaryCardOrange: {
    borderTopWidth: 3,
    borderTopColor: COLORS.warningOrange,
  },
  summaryCardBlue: {
    borderTopWidth: 3,
    borderTopColor: COLORS.primaryBlue,
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  summarySubtext: {
    fontSize: 11,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  
  // Tab Navigation
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFF',
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#8B5CF6',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: '#FFF',
  },
  
  // List Header
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  listActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginRight: 8,
  },
  filterBtn: {
    padding: 6,
  },
  
  // Tenant List
  tenantList: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  tenantCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  tenantLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  tenantAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  tenantInitial: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.successGreen,
  },
  tenantDetails: {
    flex: 1,
  },
  tenantName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  tenantRoom: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: 4,
  },
  tenantRent: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 6,
  },
  tenantDueInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tenantDueText: {
    fontSize: 11,
    color: COLORS.textLight,
    marginLeft: 4,
  },
  tenantRight: {
    alignItems: 'flex-end',
  },
  tenantAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  requestBtn: {
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  requestBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
  },
  
  // Payment Method Badge
  paymentMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  paymentMethodUPI: {
    backgroundColor: '#F0FDF4',
  },
  paymentMethodCash: {
    backgroundColor: '#FFF7ED',
  },
  paymentMethodBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  paymentMethodTextUPI: {
    color: COLORS.successGreen,
  },
  paymentMethodTextCash: {
    color: COLORS.warningOrange,
  },
  
  // Cash Payment Screen
  cashPaymentScreen: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  cashHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cashHeaderBg: {
    width: 64,
    height: 64,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  cashHeaderText: {
    flex: 1,
  },
  cashTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cashSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cashTenantList: {
    gap: 12,
  },
  cashTenantCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cashTenantLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cashTenantDetails: {
    marginLeft: 14,
  },
  cashAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primaryBlue,
    marginTop: 4,
  },
  cashTenantRight: {
    alignItems: 'flex-end',
  },
  cashActionColumn: {
    alignItems: 'center',
    gap: 8,
  },
  markCashBtn: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    minWidth: 140,
    alignItems: 'center',
  },
  markCashBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
  fullPaidBtnSmall: {
    backgroundColor: COLORS.successGreen,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 140,
    alignItems: 'center',
  },
  fullPaidBtnTextSmall: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cashPaidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cashPaidText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.successGreen,
    marginLeft: 6,
  },
  
  // Reminder Section
  reminderSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    padding: 20,
    backgroundColor: '#FFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  reminderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reminderIconBg: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  reminderText: {
    flex: 1,
  },
  reminderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  reminderSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  reminderBtn: {
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  reminderBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFF',
  },
  
  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    maxHeight: '80%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  pendingList: {
    maxHeight: 400,
  },
  pendingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  pendingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pendingInfo: {
    marginLeft: 12,
  },
  pendingName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pendingRoom: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  pendingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  pendingDue: {
    fontSize: 11,
    color: COLORS.warningOrange,
    fontWeight: '500',
    marginLeft: 4,
  },
  pendingRight: {
    alignItems: 'flex-end',
  },
  pendingAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  sendRemindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  sendRemindText: {
    fontSize: 11,
    color: COLORS.primaryBlue,
    fontWeight: '600',
    marginLeft: 4,
  },
  sendAllRemindBtn: {
    backgroundColor: COLORS.primaryBlue,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  sendAllRemindText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  
  // Bottom Navigation
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    position: 'absolute',
    bottom: 0,
    width: '100%',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  navItemActive: {
    opacity: 1,
  },
  navText: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 4,
    fontWeight: '500',
  },
  navTextActive: {
    color: COLORS.primaryBlue,
    fontWeight: '600',
  },
  
  // Status Options
  statusOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  statusOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusOptionBtnActive: {
    backgroundColor: COLORS.primaryBlue,
    borderColor: COLORS.primaryBlue,
  },
  statusOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  statusOptionTextActive: {
    color: '#FFF',
  },
  
  // Center Modal
  centerModalContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  centerModalBody: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 32,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  downloadIconBg: {
    width: 80,
    height: 80,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  centerModalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  centerModalSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  downloadActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryBlue,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: '100%',
    justifyContent: 'center',
    marginBottom: 12,
  },
  downloadActionText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  cancelBtn: {
    paddingVertical: 12,
  },
  cancelText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  
  // Message Modal
  messageModalBody: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  quickMessageContainer: {
    marginBottom: 20,
  },
  quickMessageTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  quickMessageBtn: {
    backgroundColor: '#F8FAFC',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  quickMessageText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  customMessageTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  customMessageInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: COLORS.textPrimary,
    minHeight: 100,
    marginBottom: 16,
  },
  sendMessageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryBlue,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    justifyContent: 'center',
  },
  sendMessageText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  verificationAlert: {
    marginBottom: 16,
  },
  verificationGradient: {
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  alertContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  alertText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 12,
  },
  // Premium Verification Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  verificationModalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  editBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  dateSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderRadius: 16, padding: 16, marginBottom: 20 },
  dateArrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  dateDisplay: { flex: 1, alignItems: 'center' },
  dateText: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  requestsList: { flex: 1 },
  proofCard: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 16 },
  proofHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  proofTenantInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  proofAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryBlue, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  proofAvatarText: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  proofName: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  proofRoom: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  proofAmount: { fontSize: 18, fontWeight: '800', color: COLORS.primaryBlue },
  proofLabel: { fontSize: 11, color: COLORS.textSecondary, textTransform: 'uppercase', marginBottom: 8 },
  screenshotPlaceholder: { width: '100%', height: 180, backgroundColor: '#EDF2F7', borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed', borderWidth: 2, borderColor: '#CBD5E0', overflow: 'hidden' },
  screenshotImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  proofFooter: { marginTop: 16 },
  proofTimestamp: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 },
  proofActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rejectSmallBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: COLORS.dangerRed, 
    paddingHorizontal: 8, 
    paddingVertical: 10, 
    borderRadius: 8, 
    flex: 0.8,
    justifyContent: 'center',
    marginRight: 6 
  },
  rejectSmallText: { 
    color: '#FFFFFF', 
    fontSize: 11, 
    fontWeight: '700', 
    marginLeft: 4 
  },
  verifySmallBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: COLORS.successGreen, 
    paddingHorizontal: 12, 
    paddingVertical: 10, 
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center'
  },
  verifySmallText: { 
    color: '#FFFFFF', 
    fontSize: 11, 
    fontWeight: '700', 
    marginLeft: 4 
  },
  partialBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: COLORS.warningOrange, 
    paddingHorizontal: 8, 
    paddingVertical: 10, 
    borderRadius: 8, 
    flex: 1,
    justifyContent: 'center',
    marginRight: 6 
  },
  partialBtnText: { 
    color: '#FFFFFF', 
    fontSize: 11, 
    fontWeight: '700', 
    marginLeft: 4 
  },
  tenantActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  paidBtnSmall: {
    backgroundColor: COLORS.successGreen,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
  },
  paidBtnTextSmall: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  partialPaymentSection: { backgroundColor: '#FFF7ED', borderRadius: 12, padding: 16, marginTop: 12, borderWidth: 1, borderColor: '#FDBA74' },
  partialHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  partialTitle: { fontSize: 14, fontWeight: '700', color: '#C2410C', marginLeft: 8 },
  partialRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  partialLabel: { fontSize: 12, color: '#64748B' },
  partialValue: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  remainingValue: { color: '#DC2626' },
  partialDate: { fontSize: 13, fontWeight: '600', color: COLORS.primaryBlue },
  noteSection: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 10, marginTop: 8 },
  noteLabel: { fontSize: 11, color: '#64748B', marginBottom: 4 },
  noteText: { fontSize: 12, color: COLORS.textPrimary, fontStyle: 'italic' },
  editInput: { backgroundColor: '#F8FAFC', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, fontWeight: '600', color: COLORS.textPrimary, minWidth: 100, textAlign: 'right' },
  editNoteInput: { backgroundColor: '#F8FAFC', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 12, color: COLORS.textPrimary, minHeight: 60, textAlignVertical: 'top' },
  setReminderBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryBlue, paddingVertical: 12, borderRadius: 10, justifyContent: 'center', marginTop: 12 },
  setReminderText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginLeft: 8 },
  partialModalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '85%' },
  tenantSummary: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 16, padding: 16, marginBottom: 20 },
  tenantAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.primaryBlue, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  tenantAvatarText: { fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
  tenantInfo: { flex: 1 },
  tenantName: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  tenantRoom: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  totalAmount: { fontSize: 18, fontWeight: '800', color: COLORS.primaryBlue },
  noProofsContainer: { alignItems: 'center', paddingVertical: 60 },
  noProofsText: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, marginTop: 16 },
  noProofsSubtext: { fontSize: 14, color: COLORS.textSecondary, marginTop: 8 },
  infoBox: { flexDirection: 'row', backgroundColor: '#EFF6FF', padding: 12, borderRadius: 10, marginTop: 15 },
  infoText: { fontSize: 12, color: COLORS.primaryBlue, marginLeft: 8, flex: 1 },
  verifyConfirmBtn: { backgroundColor: COLORS.successGreen, paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 20 },
  verifyConfirmText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  rejectBtn: { paddingVertical: 15, alignItems: 'center' },
  rejectText: { color: COLORS.dangerRed, fontWeight: '600' },
  fullImageModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImageCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  fullImagePreview: {
    width: width,
    height: height * 0.85,
  },
});


export default OwnerPaymentScreen;
