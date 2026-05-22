from django.urls import path
from django.conf import settings
from . import views
from django.conf.urls.static import static

urlpatterns = [
   
    path('owner/',views.register_owner),
    path('tenent/',views.register_tenent),
    path('login/',views.tenant_login),
    path('verify/',views.owner_login),
    path('details/<path:email>/', views.get_hostel_step3),
    path('owner_props/', views.get_properties_listing),
    path('tenentbeds/', views.registerbeds),
    path('apartmentbeds/', views.registerapartmentbeds),
    path('commercialbeds/', views.registercommercialbeds),
    path('getbeds/<path:email>/', views.get_tenantsbeds),
    path('getapartmentbeds/<path:email>/', views.get_apartmentbeds),
    path('getcommercialbeds/<path:email>/', views.get_commercialbeds),
    # path('deletehostel/<str:phone>/', views.delete_hostel_tenant),
    # path('deleteapartment/<str:phone>/', views.delete_apartment_tenant),
    # path('deletecommercial/<str:phone>/', views.delete_commercial_tenant),
    #  path('updatehostel/<str:phone>/', views.update_hostel_tenant),
    # path('updateapartment/<str:phone>/', views.update_apartment_tenant),
    # path('updatecommercial/<str:phone>/', views.update_commercial_tenant),
     path(
        'deletehostel/<int:id>/',
        views.delete_hostel_tenant,
        name='delete_hostel_tenant'
    ),

    # =========================
    # DELETE APARTMENT TENANT
    # =========================
    path(
        'deleteapartment/<int:id>/',
        views.delete_apartment_tenant,
        name='delete_apartment_tenant'
    ),

    # =========================
    # DELETE COMMERCIAL TENANT
    # =========================
    path(
        'deletecommercial/<int:id>/',
        views.delete_commercial_tenant,
        name='delete_commercial_tenant'
    ),
    path(
        'updatehostel/<int:id>/',
        views.update_hostel_tenant,
        name='update_hostel_tenant'
    ),

    # =========================
    # APARTMENT UPDATE
    # =========================
    path(
        'updateapartment/<int:id>/',
        views.update_apartment_tenant,
        name='update_apartment_tenant'
    ),

    # =========================
    # COMMERCIAL UPDATE
    # =========================
    path(
        'updatecommercial/<int:id>/',
        views.update_commercial_tenant,
        name='update_commercial_tenant'
    ),
    path('all-owners-data/', views.get_all_steps_data, name='all_owners_data'),
    path('update_status/', views.update_status),
    path('tenantdetails/<str:email>/', views.tenantdetails),
    path('tenantdetails/<path:email>/', views.tenant_by_email),
    path('owner-admin/', views.owner_admin_list),
    path('owner_data/<path:email>/', views.get_owner_full_details),
    path('owner-status/<path:email>/', views.update_owner_status),
    path('check-owner-status/<path:email>/', views.check_owner_status),


    path('tenantdetails/<str:email>/', views.tenantdetails), 
    path('send_request/', views.send_join_request),
    path('owner_requests/<str:email>/', views.owner_requests),
    path('update_request_status/', views.update_request_status),
    # path('tenant_notifications/<path:email>/', views.tenant_notifications),
   path(
    'tenant_notifications/<str:phone>/',
    views.tenant_notifications
),


    path('create-issue/', views.create_issue),
    path('owner-issues/<path:email>/', views.owner_issues),
    path('tenant-issues/<path:email>/', views.tenant_issues),
    path('update-issue-status/<int:issue_id>/', views.update_issue_status),
    path('update-issue-comment/<int:issue_id>/', views.update_issue_comment),
    path('delete-issue/<int:issue_id>/',views. delete_issue), 
    path('update-issue/<int:id>/', views.update_issue),
    
 
    
    
    
path(
    'check_request_status/<str:tenant_phone>/<str:owner_email>/<str:property_name>/',
    views.check_request_status
),
    path('withdraw_request/', views.withdraw_request),
    path('forgot-password/', views.forgot_password, name='forgot_password'),
    path('reset-password/<str:token>/', views.reset_password, name='reset_password'),
    path('delete_tenent_request/<path:email>/', views.delete_tenent_request),
    path('admin_home/', views.admin_home),
    path('get_all_property_basic_details/', views.get_all_property_basic_details),
    path('suspension_reason/', views.suspension_reason),
    path('get_suspension_reason/<path:email>/', views.get_suspension_reason),
    path('payment-details/<path:email>/', views.get_tenant_payment_details),
     path('create-payment/', views.create_payment),
    path('payment-status/<str:txn_ref>/', views.check_payment_status),
        path('update-payment/', views.update_payment_status),
    path('owner-payments/<path:email>/', views.get_owner_payments),
    path(
    'upload-payment-screenshot/',
    views.upload_payment_screenshot,
    name='upload_payment_screenshot'
),
    path('cash-payment/', views.cash_payment),
    path('tenant-payment-history/<path:email>/', views.get_tenant_payment_history),
    path('send-owner-notification/', views.send_owner_notification),
    path('send-tenant-notification/', views.send_tenant_notification),
    path('owner-expenses/<path:email>/', views.get_owner_expenses),
    path('add-expense/', views.add_expense),
    path('owner-tenants/<path:email>/', views.get_owner_tenants),
    path('owner_profile_update/<path:email>/', views.owner_profile_update),
    path('tenant_profile_update/<str:email>/',views.tenant_profile_update,name='tenant_profile_update'),
    path('notifications/<path:email>/', views.get_notifications),
    path('notifications/<int:notification_id>/read/', views.mark_notification_read),
    path('notifications/<path:email>/mark-all-read/', views.mark_all_notifications_read),
    path('send-otp/', views.send_otp, name='send_otp'),
    path('verify-otp/', views.verify_otp, name='verify_otp'),
    path(
    'check-user/<str:phone>/',
    views.check_user,
    name='check_user'
),
]
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
