package model;

public class Position {
    private String stockSymbol;
    private int quantity;
    private double averageBuyPrice;

    public Position(String stockSymbol) {
        this.stockSymbol = stockSymbol;
        this.quantity = 0;
        this.averageBuyPrice = 0.0;
    }

    public void buy(int buyQuantity, double buyPrice) {
        double totalOldCost = quantity * averageBuyPrice;
        double totalNewCost = buyQuantity * buyPrice;

        quantity += buyQuantity;
        averageBuyPrice = (totalOldCost + totalNewCost) / quantity;
    }

    public void sell(int sellQuantity) {
        if (sellQuantity <= quantity) {
            quantity -= sellQuantity;
        }
    }

    public String getStockSymbol() {
        return stockSymbol;
    }

    public int getQuantity() {
        return quantity;
    }

    public double getAverageBuyPrice() {
        return averageBuyPrice;
    }

    public double getMarketValue(double currentPrice) {
        return quantity * currentPrice;
    }

    public boolean isEmpty() {
        return quantity == 0;
    }
}