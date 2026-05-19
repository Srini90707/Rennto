import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Image, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import COLORS from '../../theme/colors';
import BASE_URL from '../../config/Api';

export default function OwnerPaymentHistoryScreen({ route, navigation }) {
    const { email } = route.params || {};
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedImage, setSelectedImage] = useState(null);

    useEffect(() => {
        fetchPaymentHistory();
    }, []);

    const fetchPaymentHistory = async () => {
        try {
            setLoading(true);
            
            let ownerEmail = email;
            if (!ownerEmail) {
                ownerEmail = await AsyncStorage.getItem('ownerEmail');
            }
            if (!ownerEmail) {
                console.warn('No owner email found for payment history.');
                setLoading(false);
                return;
            }

            const response = await fetch(`${BASE_URL}/api/owner-payments/${encodeURIComponent(ownerEmail)}/`);
            const data = await response.json();
            
            if (Array.isArray(data)) {
                // Filter out synthetic 'not yet paid' records (txn_ref starts with PEND- without screenshot usually)
                // We want to show all real payment attempts (Success, Paid, Pending Verification, Cash, etc)
                const historyPayments = data.filter(p => {
                    if (p.txn_ref && String(p.txn_ref).startsWith('PEND-') && !p.payment_screenshot) {
                        return false;
                    }
                    return true;
                });
                
                setPayments(historyPayments);
            }
        } catch (error) {
            console.error('Fetch payment history error:', error);
        } finally {
            setLoading(false);
        }
    };

    const renderPaymentItem = ({ item }) => {
        const isCash = item.txn_ref && String(item.txn_ref).startsWith('CASH-');
        const paymentType = isCash ? 'Cash Payment' : 'UPI Payment';
        const isSuccess = item.status && (item.status.toLowerCase() === 'success' || item.status.toLowerCase() === 'paid' || item.status.toLowerCase() === 'verified');

        return (
            <View style={styles.paymentCard}>
                <View style={styles.cardHeader}>
                    <View>
                        <Text style={styles.tenantName}>{item.tenant_name || 'Tenant'}</Text>
                        <Text style={styles.propertyName}>{item.property_name}</Text>
                    </View>
                    <Text style={styles.amount}>₹{item.amount}</Text>
                </View>

                <View style={styles.paymentInfoRow}>
                    <View style={styles.typeBadge}>
                        <Ionicons name={isCash ? "cash-outline" : "qr-code-outline"} size={14} color="#6366F1" />
                        <Text style={styles.typeText}>{paymentType}</Text>
                    </View>
                    {item.payment_screenshot && (
                        <TouchableOpacity onPress={() => setSelectedImage(item.payment_screenshot)}>
                            <Image source={{ uri: item.payment_screenshot }} style={styles.thumbnail} />
                        </TouchableOpacity>
                    )}
                </View>
                
                <View style={styles.cardFooter}>
                    <View style={styles.dateRow}>
                        <Ionicons name="calendar-outline" size={14} color={COLORS.TEXT_LIGHT} />
                        <Text style={styles.dateText}>
                            {new Date(item.created_at).toLocaleDateString()}
                        </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: isSuccess ? '#DCFCE7' : '#FEF9C3' }]}>
                        <Ionicons name={isSuccess ? "checkmark-circle" : "time"} size={14} color={isSuccess ? COLORS.SUCCESS : '#EAB308'} />
                        <Text style={[styles.statusText, { color: isSuccess ? '#15803D' : '#CA8A04' }]}>{item.status || 'Pending'}</Text>
                    </View>
                </View>
            </View>
        );
    };

    if (loading) {
        return (
            <View style={styles.centered}>
                <ActivityIndicator size="large" color={COLORS.PRIMARY} />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color={COLORS.TEXT_PRIMARY} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Payment History</Text>
                <View style={{ width: 24 }} />
            </View>

            <FlatList
                data={payments}
                renderItem={renderPaymentItem}
                keyExtractor={(item, index) => index.toString()}
                contentContainerStyle={styles.listContainer}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="receipt-outline" size={64} color="#ccc" />
                        <Text style={styles.emptyText}>No payment history found</Text>
                    </View>
                }
                refreshing={loading}
                onRefresh={fetchPaymentHistory}
            />

            <Modal visible={!!selectedImage} transparent={true} onRequestClose={() => setSelectedImage(null)} animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={styles.closeModalBtn} onPress={() => setSelectedImage(null)}>
                        <Ionicons name="close" size={32} color="#FFF" />
                    </TouchableOpacity>
                    {selectedImage && (
                        <Image source={{ uri: selectedImage }} style={styles.fullImage} resizeMode="contain" />
                    )}
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 20,
        backgroundColor: COLORS.WHITE,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: COLORS.TEXT_PRIMARY,
    },
    backBtn: {
        padding: 4,
    },
    listContainer: {
        padding: 16,
    },
    paymentCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    tenantName: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.TEXT_PRIMARY,
    },
    propertyName: {
        fontSize: 12,
        color: COLORS.TEXT_SECONDARY,
        marginTop: 2,
    },
    amount: {
        fontSize: 18,
        fontWeight: '800',
        color: COLORS.SUCCESS,
    },
    paymentInfoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 12,
        marginBottom: 12,
    },
    typeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EEF2FF',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        gap: 4,
    },
    typeText: {
        fontSize: 12,
        color: '#4F46E5',
        fontWeight: '600',
    },
    thumbnail: {
        width: 44,
        height: 44,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    dateRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    dateText: {
        fontSize: 12,
        color: COLORS.TEXT_LIGHT,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '700',
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 100,
    },
    emptyText: {
        marginTop: 16,
        fontSize: 16,
        color: COLORS.TEXT_LIGHT,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeModalBtn: {
        position: 'absolute',
        top: 50,
        right: 20,
        zIndex: 10,
        padding: 8,
    },
    fullImage: {
        width: '90%',
        height: '80%',
    },
});
