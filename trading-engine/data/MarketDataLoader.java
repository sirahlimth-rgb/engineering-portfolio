package data;

import model.PriceData;

import java.io.BufferedReader;
import java.io.FileReader;
import java.util.ArrayList;
import java.util.List;

public class MarketDataLoader {

    public List<String> getStockNames(String filePath) {
        List<String> stockNames = new ArrayList<>();

        try {
            BufferedReader br = new BufferedReader(new FileReader(filePath));
            String headerLine = br.readLine();
            br.close();

            if (headerLine != null) {
                String[] headers = headerLine.split(",");

                // first column is Date, so start from index 1
                for (int i = 1; i < headers.length; i++) {
                    stockNames.add(headers[i].trim());
                }
            }
        } catch (Exception e) {
            System.out.println("Error reading CSV header: " + e.getMessage());
        }

        return stockNames;
    }

    public List<PriceData> loadData(String filePath, String stockSymbol) {
        List<PriceData> priceList = new ArrayList<>();

        try {
            BufferedReader br = new BufferedReader(new FileReader(filePath));
            String headerLine = br.readLine();

            if (headerLine == null) {
                br.close();
                return priceList;
            }

            String[] headers = headerLine.split(",");
            int stockColumnIndex = -1;

            for (int i = 0; i < headers.length; i++) {
                if (headers[i].trim().equalsIgnoreCase(stockSymbol)) {
                    stockColumnIndex = i;
                    break;
                }
            }

            if (stockColumnIndex == -1) {
                System.out.println("Stock column not found in CSV file.");
                br.close();
                return priceList;
            }

            String line;
            while ((line = br.readLine()) != null) {
                String[] parts = line.split(",");

                if (parts.length <= stockColumnIndex) {
                    continue;
                }

                String date = parts[0].trim();
                String priceText = parts[stockColumnIndex].trim();

                if (priceText.isEmpty()) {
                    continue;
                }

                double closePrice = Double.parseDouble(priceText);
                priceList.add(new PriceData(date, closePrice));
            }

            br.close();
        } catch (Exception e) {
            System.out.println("Error loading CSV file: " + e.getMessage());
        }

        return priceList;
    }

    public List<PriceData> filterByMonthRange(List<PriceData> allData, int startMonth, int endMonth) {
        List<PriceData> filteredData = new ArrayList<>();

        for (PriceData data : allData) {
            String date = data.getDate();
            int month = Integer.parseInt(date.substring(5, 7));

            if (month >= startMonth && month <= endMonth) {
                filteredData.add(data);
            }
        }

        return filteredData;
    }

    public int getYearFromData(List<PriceData> dataList) {
        if (dataList == null || dataList.isEmpty()) {
            return 0;
        }

        String firstDate = dataList.get(0).getDate();
        return Integer.parseInt(firstDate.substring(0, 4));
    }
}