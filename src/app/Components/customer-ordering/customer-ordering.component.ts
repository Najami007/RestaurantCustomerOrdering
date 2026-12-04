import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, inject, OnInit, Output } from '@angular/core';
import { environment } from '../../../environments/environment.development';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';


@Component({
  selector: 'app-customer-ordering',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './customer-ordering.component.html',
  styleUrl: './customer-ordering.component.scss'
})
export class CustomerOrderingComponent implements OnInit {

  readonly http = inject(HttpClient);
  readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);

  // Emits the completed order to the parent component.
  // The parent can call your actual order API.
  @Output() orderPlaced = new EventEmitter<any>();


  categoriesList: any[] = [];
  tempRecipeList: any[] = [];
  RecipeList: any[] = [];
  categorizedRecipeList: any[] = [];

  selectedCategory: any = 0;

  cartList: any[] = [];

  searchText = '';
  showCart = false;
  showCheckout = false;

  customerName = '';
  customerPhone = '';
  customerAddress = '';
  remarks = '';
  tableID: any = 0;

  ngOnInit(): void {
    this.getCompany();
    this.getCategories();
    this.route.queryParams.subscribe(params => {

      const tmpTableID = params['tid'];

      if (tmpTableID != undefined && tmpTableID != null && tmpTableID != '') {

        // New table ID from URL
        this.tableID = tmpTableID;
        this.isLinkExpired = false;
        this.setTableToLocalStorage(this.tableID);

      }
      else {

        // Get existing table ID if not expired
        this.getTableIDFromLocalStorage();

      }
      this.checkValidTable()

    });
  }




  expiryCheckInterval: any;
  isLinkExpired: boolean = false;
  private readonly TABLE_STORAGE_KEY = 'CusTID';
  private readonly TABLE_EXPIRY_KEY = 'CusTID_Expiry';

  private readonly EXPIRY_HOURS = 6;

  setTableToLocalStorage(tableID: any): void {

    if (!tableID) return;

    const currentTime = new Date().getTime();

    // Expiry time after 12 hours
    const expiryTime = currentTime +  (this.EXPIRY_HOURS * 60 * 60 * 1000); //(0.5 * 60 * 1000); // +

    localStorage.setItem(this.TABLE_STORAGE_KEY, tableID.toString());
    localStorage.setItem(this.TABLE_EXPIRY_KEY, expiryTime.toString());

    // Check expiry every 20 Minutes
    this.startExpiryCheck();

  }

  getTableIDFromLocalStorage(): void {

    const tableID = localStorage.getItem(this.TABLE_STORAGE_KEY);
    const expiryTime = localStorage.getItem(this.TABLE_EXPIRY_KEY);

    if (!tableID || !expiryTime) {
      this.clearTableStorage();
      this.isLinkExpired = true;
      return;
    }

    const currentTime = new Date().getTime();

    if (currentTime >= Number(expiryTime)) {

      this.clearTableStorage();

      this.tableID = null;
      this.isLinkExpired = true;

      return;
    }

    this.tableID = tableID;
    this.isLinkExpired = false;
  }

  clearTableStorage(): void {

    localStorage.removeItem(this.TABLE_STORAGE_KEY);
    localStorage.removeItem(this.TABLE_EXPIRY_KEY);
    localStorage.clear();

  }


  startExpiryCheck(): void {

    // Prevent multiple intervals
    this.stopExpiryCheck();

    this.expiryCheckInterval = setInterval(() => {
      console.log('Checking table link expiry...');

      this.getTableIDFromLocalStorage();

      if (this.isLinkExpired) {
        console.log('Table link expired. Storage cleared.');
        this.removeTableIDFromUrl();
        this.stopExpiryCheck();
      }

    }, 10 * 60 * 1000);
  }

  tableTitle:any = [];

  checkValidTable() {
    this.http.get(environment.mainApi + 'res/GetTable').subscribe(
      (Response: any) => {

        var TableList = Response;
        console.log(Response);
        var curTable = TableList.filter((e: any) => e.tableID == this.tableID);
      
       
        if (curTable.length == 0) {
           console.log('Table No not Valid ',)
          this.isLinkExpired = true;
          this.clearTableStorage();
        }
          this.tableTitle = curTable[0].tableTitle;

      }
    )
  }


  removeTableIDFromUrl(): void {
    alert('removeUrl')
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        tid: null
      },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });

  }



  stopExpiryCheck(): void {

    if (this.expiryCheckInterval) {
      clearInterval(this.expiryCheckInterval);
      this.expiryCheckInterval = null;
    }
  }

  ngOnDestroy(): void {
    this.stopExpiryCheck();
  }



  companyProfile: any = [];

  getCompany() {
    var url = `${environment.mainApi}cmp/getcompanyprofile`;

    this.http.get(url).subscribe(
      {
        next: (Response: any) => {
          this.companyProfile = Response;
          this.cashGstValue = Response[0].cashGst;
          this.bankGstValue = Response[0].cardGst;
        },
        error: (error: any) => {
          console.log(error);
        }
      }
    )
  }




  // ---------------------------------------------------
  // CATEGORY AND RECIPE METHODS
  // ---------------------------------------------------

  getCategories(): void {

    this.http.get(
      environment.mainApi +
      'res/GetRecipeCategories'
    ).subscribe({
      next: (Response: any) => {

        this.categoriesList = [
          {
            recipeCatID: 0,
            recipeCatTitle: 'ALL',
            prodFlag: false
          },
          ...(Array.isArray(Response) ? Response : [])
        ];

        this.getRecipeList({
          recipeCatID: 0,
          prodFlag: false
        });

      },
      error: (Error: any) => {
        console.error('Error loading categories:', Error);
      }
    });
  }

  getRecipeList(item: any): void {

    this.selectedCategory = item.recipeCatID;

    this.http.get(
      environment.mainApi +
      'res/GetAllRecipesCatWise?CatID=' +
      item.recipeCatID +
      '&reqFlag=' +
      (item.prodFlag ?? false)
    ).subscribe({
      next: (Response: any) => {
        this.tempRecipeList = Array.isArray(Response) ? Response : [];
        this.RecipeList = [...this.tempRecipeList];

        // Group recipes category-wise
        this.groupRecipesByCategory();

      },
      error: (Error: any) => {

        console.error('Error loading recipes:', Error);

        this.tempRecipeList = [];
        this.RecipeList = [];
        this.categorizedRecipeList = [];

      }
    });

  }

  selectCategory(item: any): void {
    this.searchText = '';
    this.getRecipeList(item);
  }


  groupRecipesByCategory(): void {

    this.categorizedRecipeList = this.categoriesList
      .filter((cat: any) => cat.recipeCatID !== 0)
      .map((category: any) => {

        return {
          ...category,
          recipes: this.RecipeList.filter(
            (recipe: any) => recipe.recipeCatID === category.recipeCatID
          )
        };

      })
      .filter((category: any) => category.recipes.length > 0);

  }

  // ---------------------------------------------------
  // RECIPE DISPLAY METHODS
  // ---------------------------------------------------

  getRecipeID(item: any): any {
    return item?.recipeID;
  }

  getRecipeTitle(item: any): string {
    return item?.recipeTitle || 'Unnamed Item';
  }

  getRecipePrice(item: any): number {
    return Number(item?.recipeSalePrice || 0);
  }

  getRecipeImage(item: any): string {
    return (
      item?.recipeImage ||
      item?.image ||
      item?.imageUrl ||
      'assets/images/no-image.png'
    );
  }

  getRecipeDescription(item: any): string {
    return (
      item?.recipeDescription ||
      item?.description ||
      'Freshly prepared for you.'
    );
  }

  formatPrice(price: number): string {
    return Number(price || 0).toLocaleString('en-PK', {
      maximumFractionDigits: 2
    });
  }

  get filteredRecipes(): any[] {
    const search = this.searchText.trim().toLowerCase();

    if (!search) {
      return this.RecipeList;
    }

    return this.RecipeList.filter((item: any) => {
      const title = this.getRecipeTitle(item).toLowerCase();
      const description = this.getRecipeDescription(item).toLowerCase();

      return title.includes(search) || description.includes(search);
    });
  }

  // ---------------------------------------------------
  // CART METHODS
  // ---------------------------------------------------

  addToCart(item: any): void {

    const recipeID = this.getRecipeID(item);

    if (recipeID == null) {
      console.error('Recipe ID is missing:', item);
      return;
    }

    // Find existing item in cart.
    const existingItem = this.cartList.find(
      (x: any) => x.recipeID == recipeID
    );

    if (existingItem) {
      existingItem.quantity++;
    } else {
      this.cartList.push({
        recipeID: recipeID,
        recipeTitle: this.getRecipeTitle(item),
        recipeSalePrice: this.getRecipePrice(item),
        quantity: 1,
        recipeImage: this.getRecipeImage(item)
      });
    }
  }

  increaseQty(cartItem: any): void {
    if (!cartItem) {
      return;
    }

    cartItem.quantity++;
  }

  decreaseQty(cartItem: any): void {
    if (!cartItem) {
      return;
    }

    if (cartItem.quantity > 1) {
      cartItem.quantity--;
    } else {
      this.removeFromCart(cartItem);
    }
  }

  // Use this method from the HTML instead of writing
  // cartList.find(x => ...) inside the Angular template.
  getCartItem(item: any): any {
    const recipeID = this.getRecipeID(item);

    return this.cartList.find(
      (x: any) => x.recipeID == recipeID
    );
  }

  // Recommended template method for decreasing quantity.
  decreaseItemQty(item: any): void {
    const cartItem = this.getCartItem(item);

    if (cartItem) {
      this.decreaseQty(cartItem);
    }
  }

  increaseItemQty(item: any): void {
    const cartItem = this.getCartItem(item);

    if (cartItem) {
      this.increaseQty(cartItem);
    }
  }

  getCartQuantity(item: any): number {
    const cartItem = this.getCartItem(item);

    return cartItem ? cartItem.quantity : 0;
  }

  removeFromCart(cartItem: any): void {
    this.cartList = this.cartList.filter(
      (x: any) => x.recipeID != cartItem.recipeID
    );
  }

  clearCart(): void {
    this.cartList = [];
  }

  // ---------------------------------------------------
  // CART TOTALS
  // ---------------------------------------------------

  get cartCount(): number {
    return this.cartList.reduce(
      (total: number, item: any) => total + Number(item.quantity || 0),
      0
    );
  }

  get cartTotal(): number {
    return this.cartList.reduce(
      (total: number, item: any) =>
        total +
        (Number(item.recipeSalePrice || 0) * Number(item.quantity || 0)),
      0
    );
  }

  cashGstValue: any = 0;
  bankGstValue: any = 0;
  serviceChargesValue: any = 5.5;

  get cashGSTAmount(): number {
    return (Number(this.cartTotal) * this.cashGstValue) / 100;
  }

  get bankGstAmount(): number {
    return (this.cartTotal * this.bankGstValue) / 100;
  }

  get serviceChargesAmount(): number {
    return (this.cartTotal * this.serviceChargesValue) / 100;
  }


  getItemTotal(item: any): number {
    return Number(item.recipeSalePrice || 0) * Number(item.quantity || 0);
  }

  // ---------------------------------------------------
  // CHECKOUT AND ORDER
  // ---------------------------------------------------

  openCart(): void {
    this.showCart = true;
    this.showCheckout = false;
  }

  closeCart(): void {
    this.showCart = false;
    this.showCheckout = false;
  }

  proceedToCheckout(): void {
    if (this.cartList.length === 0) {
      alert('Your cart is empty.');
      return;
    }

    this.showCheckout = true;
  }

  backToCart(): void {
    this.showCheckout = false;
  }

  placeOrder(): void {

    if (this.cartList.length === 0) {
      alert('Please add items to your cart.');
      return;
    }

    if (!this.customerName.trim()) {
      alert('Please enter your name.');
      return;
    }

    if (!this.customerPhone.trim()) {
      alert('Please enter your phone number.');
      return;
    }

    var tmpOrderDetail = this.cartList.map((item: any) => ({
      recipeID: item.recipeID,
      recipeTitle: item.recipeTitle,
      salePrice: item.recipeSalePrice,
      quantity: item.quantity,
      totalAmount: this.getItemTotal(item)
    }));

    const orderPayload = {
      TableID: this.tableID,
      customerName: this.customerName,
      ContactNo: this.customerPhone,
      Remarks: this.remarks,
      TotalAmount: this.cartTotal,
      orderDetail: JSON.stringify(tmpOrderDetail),
      UserID: 0,
    };

    // Send the completed order to the parent component.
    // The parent component should call your actual order API.
    this.insert(orderPayload);
  }

  insert(postData: any) {
    var url = `${environment.mainApi}res/InsertCustomerOrder`;

    this.http.post(url, postData).subscribe(
      {
        next: (Response: any) => {
          if (Response.msg == 'Data Saved Successfully') {
            localStorage.setItem('OrdNo', Response.cusOrderNo);
            this.localOrderNo = Response.cusOrderNo;
            alert(Response.msg);
            this.reset();

          } else {
            alert(Response.msg);
          }
        },
        error: (error: any) => {
          console.log(error);
        }
      }
    )
  }

  reset() {
    this.customerName = '';
    this.customerPhone = '';
    this.remarks = '';
    this.cartList = [];
    this.closeCart();
  }

  // ---------------------------------------------------
  // CUSTOMER ORDER TRACKING
  // ---------------------------------------------------

  localOrderNo: any = localStorage.getItem('OrdNo');

  showMyOrder = false;
  orderLoading = false;

  currentOrder: any = null;
  currentOrderDetails: any[] = [];

  orderStatus = '';
  orderStatusColor = '';


  // ---------------------------------------------------
  // CUSTOMER ORDER TRACKING
  // ---------------------------------------------------

  openMyOrder(): void {

    this.localOrderNo = localStorage.getItem('OrdNo');

    if (!this.localOrderNo) {
      alert('No order found.');
      return;
    }

    this.showMyOrder = true;
    this.showCart = false;
    this.showCheckout = false;

    this.getCustomerOrder();
  }


  closeMyOrder(): void {
    this.showMyOrder = false;

    this.currentOrder = null;
    this.currentOrderDetails = [];
  }

  getCustomerOrder(): void {

    if (!this.localOrderNo) {
      return;
    }

    this.orderLoading = true;

    const url = `${environment.mainApi}res/GetHoldedCusOrderDetail?OrderNo=${this.localOrderNo}`;

    this.http.get(url).subscribe({

      next: (Response: any) => {
        this.orderLoading = false;

        if (!Array.isArray(Response) || Response.length === 0) {
          this.currentOrder = null;
          this.currentOrderDetails = [];
          alert('Order not found.');
          return;
        }

        this.currentOrder = { ...Response[0] };
        this.currentOrderDetails = Response;

        // Total quantity
        const totalItems = this.currentOrderDetails.reduce(
          (total: number, item: any) =>
            total + Number(item.quantity || 0), 0
        );

        // Product subtotal
        const subTotal = this.currentOrderDetails.reduce(
          (total: number, item: any) =>
            total + (
              Number(item.quantity || 0) *
              Number(item.salePrice || 0)
            ), 0
        );

        // Service Charges
        const serviceCharges =
          (subTotal * Number(this.serviceChargesValue || 0)) / 100;

        // GST for Cash Payment
        const cashGstAmount =
          (subTotal * Number(this.cashGstValue || 0)) / 100;

        // GST for Bank Payment
        const bankGstAmount =
          (subTotal * Number(this.bankGstValue || 0)) / 100;

        // Total payable through Cash
        const cashNetTotal =
          subTotal + serviceCharges + cashGstAmount;

        // Total payable through Bank
        const bankNetTotal =
          subTotal + serviceCharges + bankGstAmount;

        // Assign calculated values
        this.currentOrder.totalItems = totalItems;
        this.currentOrder.subTotal = subTotal;

        this.currentOrder.serviceCharges = serviceCharges;
        this.currentOrder.serviceChargesValue = this.serviceChargesValue;

        this.currentOrder.cashGstAmount = cashGstAmount;
        this.currentOrder.cashGstValue = this.cashGstValue;
        this.currentOrder.cashNetTotal = cashNetTotal;

        this.currentOrder.bankGstAmount = bankGstAmount;
        this.currentOrder.bankGstValue = this.bankGstValue;
        this.currentOrder.bankNetTotal = bankNetTotal;

        this.orderStatus =
          this.currentOrder.orderStatus ||
          this.currentOrder.status ||
          'Pending';

        this.setOrderStatusStyle();

      },

      error: (Error: any) => {

        this.orderLoading = false;

        console.error('Error loading customer order:', Error);

        this.currentOrder = null;
        this.currentOrderDetails = [];

        alert('Unable to load your order. Please try again.');

      }

    });

  }


  setOrderStatusStyle(): void {

    const status = (this.orderStatus || '').toLowerCase();

    switch (status) {

      case 'pending':
      case 'placed':
      case 'received':
        this.orderStatusColor = 'pending';
        break;

      case 'processing':
      case 'approved':
      case 'in progress':
        this.orderStatusColor = 'preparing';
        break;

      case 'ready':
      case 'completed':
      case 'served':
        this.orderStatusColor = 'completed';
        break;

      case 'cancelled':
      case 'canceled':
        this.orderStatusColor = 'cancelled';
        break;

      default:
        this.orderStatusColor = 'pending';
        break;
    }
  }


  // Refresh order status manually
  refreshOrder(): void {
    this.getCustomerOrder();
  }


  // Order detail helpers
  getOrderItemName(item: any): string {
    return item?.recipeTitle || item?.productName || item?.name || 'Item';
  }

  getOrderItemQty(item: any): number {
    return Number(item?.quantity || item?.qty || 0);
  }

  getOrderItemPrice(item: any): number {
    return Number(item?.salePrice || item?.price || item?.recipeSalePrice || 0);
  }

  getOrderItemTotal(item: any): number {
    return this.getOrderItemQty(item) * this.getOrderItemPrice(item);
  }

  getOrderTotal(): number {
    return this.currentOrderDetails.reduce(
      (total: number, item: any) => total + this.getOrderItemTotal(item),
      0
    );
  }


  getOrderItemCount(): number {
    return this.currentOrderDetails.reduce(
      (total: number, item: any) => total + this.getOrderItemQty(item),
      0
    );
  }

  getFinalOrderTotal(): number {
    return Number(
      this.currentOrder?.TotalAmount ??
      this.currentOrder?.totalAmount ??
      this.currentOrder?.NetTotal ??
      this.getOrderTotal()
    );
  }



  //////////////// Review Functionality////////////////////////

  showReviewPopup: boolean = false;

  review = {
    cusOrderNo: 0,
    tableID: 0,
    rating: 0,
    foodRating: 0,
    serviceRating: 0,
    feebBackRemarks: ''
  };

  openReviewPopup(cusOrderNo: number): void {

    this.review = {
      cusOrderNo: cusOrderNo,
      tableID: this.tableID,
      rating: 0,
      foodRating: 0,
      serviceRating: 0,
      feebBackRemarks: ''
    };

    this.showReviewPopup = true;

  }


  setRating(type: string, rating: number): void {

    if (type === 'overall') {
      this.review.rating = rating;
    }
    else if (type === 'food') {
      this.review.foodRating = rating;
    }
    else if (type === 'service') {
      this.review.serviceRating = rating;
    }

  }


  insertReviews() {
    if (!this.review) {
      return;
    }

    if (this.review.rating == 0) {
      alert('Please Add Some Ratings');
      return;
    }

    const url = `${environment.mainApi}res/InsertCusOrderRating`;

    this.http.post(url, this.review).subscribe({
      next: (response: any) => {


        alert(response.msg);

        this.review = {
          ...this.review,
          rating: 0,
          feebBackRemarks: ''
        };

        this.showReviewPopup = false;

      },
      error: (error: any) => {
        console.log(error);
        console.error('Review submission error:', error.error.msg);
        alert('Something went wrong while submitting your review.');
      }
    });
  }





}




