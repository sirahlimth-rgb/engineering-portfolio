package model;

import java.time.LocalDate;

public class Transaction {
    private LocalDate date;
    private String stockSymbol;
    private String type;
    private int quantity;
    private double price;
    private double totalValue;

    public Transaction(LocalDate date, String stockSymbol, String type, int quantity, double price) {
        this.date = date;
        this.stockSymbol = stockSymbol;
        this.type = type;
        this.quantity = quantity;
        this.price = price;
        this.totalValue = quantity * price;
    }

    public LocalDate getDate() {
        return date;
    }

    public String getStockSymbol() {
        return stockSymbol;
    }

    public String getType() {
        return type;
    }

    public int getQuantity() {
        return quantity;
    }

    public double getPrice() {
        return price;
    }

    public double getTotalValue() {
        return totalValue;
    }

    @Override
    public String toString() {
        return date + " | " + type + " | " + stockSymbol + " | Qty: " + quantity +
               " | Price: " + price + " | Total: " + totalValue;
    }
}