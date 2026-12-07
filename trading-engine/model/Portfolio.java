package model;

public class Portfolio {
    private double cash;
    private int quantityOwned;

    public Portfolio(double cash) {
        this.cash = cash;
        this.quantityOwned = 0;
    }

    public double getCash() {
        return cash;
    }

    public int getQuantityOwned() {
        return quantityOwned;
    }

    public boolean canBuy(double stockPrice, int quantity) {
        double totalCost = stockPrice * quantity;
        return cash >= totalCost;
    }

    public boolean buyStock(double stockPrice, int quantity) {
        double totalCost = stockPrice * quantity;

        if (cash >= totalCost) {
            cash = cash - totalCost;
            quantityOwned = quantityOwned + quantity;
            return true;
        }

        return false;
    }

    public boolean sellStock(double stockPrice, int quantity) {
        if (quantityOwned >= quantity) {
            double totalSellValue = stockPrice * quantity;
            cash = cash + totalSellValue;
            quantityOwned = quantityOwned - quantity;
            return true;
        }

        return false;
    }

    public double calculateFinalValue(double latestStockPrice) {
        return cash + (quantityOwned * latestStockPrice);
    }
}