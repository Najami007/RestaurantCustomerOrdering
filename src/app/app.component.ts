import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CustomerOrderingComponent } from './Components/customer-ordering/customer-ordering.component';
import { environment } from '../environments/environment.development';
import { HttpClient } from '@angular/common/http';
import $ from 'jquery';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CustomerOrderingComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  title = 'RestCustomerOrder';

  readonly http = inject(HttpClient);

  ngOnInit() {
    setTimeout(() => {
      this.stopLoaderDark();
    }, 500);

  }





  startLoaderDark() {
    $(".loaderDark").show();

  }

  stopLoaderDark() {
    $(".loaderDark").fadeOut(500);
  }


}
