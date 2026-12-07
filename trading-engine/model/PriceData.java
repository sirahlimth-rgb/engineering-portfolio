package model;

public class PriceData {
    private String date;
    private double closePrice;

    public PriceData(String date, double closePrice) {
        this.date = date;
        this.closePrice = closePrice;
    }

    public String getDate() {
        return date;
    }

    public double getClosePrice() {
        return closePrice;
    }
}